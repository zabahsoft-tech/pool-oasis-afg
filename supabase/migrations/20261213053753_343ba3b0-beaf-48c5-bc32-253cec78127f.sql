CREATE OR REPLACE FUNCTION private.hr_clock_date(_t uuid, _u uuid)
RETURNS date LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE s public.hr_settings := public.hr_settings_for(_t); d date;
BEGIN
  d := (now() AT TIME ZONE s.timezone)::date;
  -- still inside last night's overnight shift and not clocked in for it yet
  IF EXISTS (SELECT 1 FROM public.shift_assignments sa JOIN public.shift_templates st ON st.id=sa.template_id
       WHERE sa.tenant_id=_t AND sa.user_id=_u AND sa.work_date=d-1 AND st.end_time <= st.start_time
         AND now() < ((d + st.end_time) AT TIME ZONE s.timezone))
     AND NOT EXISTS (SELECT 1 FROM public.attendance_records ar WHERE ar.tenant_id=_t AND ar.user_id=_u AND ar.work_date=d-1)
  THEN RETURN d-1; END IF;
  -- arriving shortly before a shift that starts just after midnight
  IF NOT EXISTS (SELECT 1 FROM public.shift_assignments sa WHERE sa.tenant_id=_t AND sa.user_id=_u AND sa.work_date=d)
     AND NOT EXISTS (SELECT 1 FROM public.attendance_records ar WHERE ar.tenant_id=_t AND ar.user_id=_u AND ar.work_date IN (d, d+1))
     AND EXISTS (SELECT 1 FROM public.shift_assignments sa JOIN public.shift_templates st ON st.id=sa.template_id
       WHERE sa.tenant_id=_t AND sa.user_id=_u AND sa.work_date=d+1
         AND ((d+1 + st.start_time) AT TIME ZONE s.timezone) - now() <= interval '2 hours')
  THEN RETURN d+1; END IF;
  RETURN d;
END $fn$;
REVOKE ALL ON FUNCTION private.hr_clock_date(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.clock_in()
 RETURNS attendance_records LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE t uuid := public.current_tenant_id(); d date; rid uuid; r public.attendance_records;
BEGIN
  IF t IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=auth.uid() AND ur.tenant_id=t AND p.active AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer')) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  d := private.hr_clock_date(t, auth.uid());
  IF EXISTS (SELECT 1 FROM public.attendance_records WHERE tenant_id=t AND user_id=auth.uid() AND (work_date=d OR (clock_out IS NULL AND clock_in > now()-interval '20 hours'))) THEN RAISE EXCEPTION 'hr_already_clocked_in'; END IF;
  INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in) VALUES (t,auth.uid(),d,now()) RETURNING id INTO rid;
  PERFORM public._hr_recompute(rid);
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION private.officer_clock(_user_id uuid, _kind text)
 RETURNS attendance_records LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'private' AS $function$
DECLARE t uuid := public.current_tenant_id(); d date; rid uuid; r public.attendance_records;
BEGIN
  IF NOT private.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  IF _kind NOT IN ('in','out') THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=_user_id AND ur.tenant_id=t AND p.active
     AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer')) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  PERFORM 1 FROM public.tenants WHERE id=t FOR UPDATE;
  d := private.hr_clock_date(t, _user_id);
  IF _kind='in' THEN
    IF EXISTS (SELECT 1 FROM public.attendance_records WHERE tenant_id=t AND user_id=_user_id AND (work_date=d OR (clock_out IS NULL AND clock_in > now()-interval '20 hours'))) THEN RAISE EXCEPTION 'hr_already_clocked_in'; END IF;
    INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in) VALUES (t,_user_id,d,now()) RETURNING id INTO rid;
  ELSE
    SELECT id INTO rid FROM public.attendance_records WHERE tenant_id=t AND user_id=_user_id AND clock_out IS NULL AND clock_in > now()-interval '20 hours' ORDER BY clock_in DESC LIMIT 1 FOR UPDATE;
    IF rid IS NULL THEN RAISE EXCEPTION 'hr_not_clocked_in'; END IF;
    UPDATE public.attendance_records SET clock_out=now() WHERE id=rid;
  END IF;
  PERFORM public._hr_recompute(rid);
  SELECT * INTO r FROM public.attendance_records WHERE id=rid;
  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (t, auth.uid(), 'attendance_desk_clock_'||_kind, 'hr', jsonb_build_object('record', rid, 'staff', _user_id, 'work_date', r.work_date));
  RETURN r;
END $function$;

DROP FUNCTION public.attendance_desk_today();
DROP FUNCTION private.attendance_desk_today();
CREATE FUNCTION private.attendance_desk_today()
 RETURNS TABLE(user_id uuid, full_name text, role text, work_date date, shift_name text, shift_start time, shift_end time, on_leave boolean, record_id uuid, clock_in timestamptz, clock_out timestamptz, late_minutes integer, early_minutes integer, record_date date, shift_date date)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'private' AS $function$
DECLARE t uuid := public.current_tenant_id(); d date;
BEGIN
  IF NOT private.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  d := (now() AT TIME ZONE (public.hr_settings_for(t)).timezone)::date;
  RETURN QUERY
  SELECT s.user_id, p.full_name, s.role, d, st.name, st.start_time, st.end_time,
    EXISTS (SELECT 1 FROM public.leave_requests l WHERE l.tenant_id=t AND l.user_id=s.user_id AND l.status='approved' AND l.starts_on<=d AND l.ends_on>=d),
    a.id, a.clock_in, a.clock_out, a.late_minutes, a.early_minutes, a.work_date, sd.shift_date
  FROM (SELECT DISTINCT ON (ur.user_id) ur.user_id, ur.role::text AS role FROM public.user_roles ur
        WHERE ur.tenant_id=t AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer') ORDER BY ur.user_id, ur.role) s
  JOIN public.profiles p ON p.id=s.user_id AND p.active
  LEFT JOIN LATERAL (SELECT ar.* FROM public.attendance_records ar WHERE ar.tenant_id=t AND ar.user_id=s.user_id
      AND (ar.work_date IN (d, d+1) OR (ar.work_date=d-1 AND ar.clock_out IS NULL AND ar.clock_in > now()-interval '20 hours'))
      ORDER BY (ar.clock_out IS NULL) DESC, ar.work_date DESC LIMIT 1) a ON true
  CROSS JOIN LATERAL (SELECT coalesce(a.work_date, private.hr_clock_date(t, s.user_id)) AS shift_date) sd
  LEFT JOIN public.shift_assignments sa ON sa.tenant_id=t AND sa.user_id=s.user_id AND sa.work_date=sd.shift_date
  LEFT JOIN public.shift_templates st ON st.id=sa.template_id
  ORDER BY p.full_name;
END $function$;
REVOKE ALL ON FUNCTION private.attendance_desk_today() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.attendance_desk_today() TO authenticated, service_role;
CREATE FUNCTION public.attendance_desk_today()
 RETURNS TABLE(user_id uuid, full_name text, role text, work_date date, shift_name text, shift_start time, shift_end time, on_leave boolean, record_id uuid, clock_in timestamptz, clock_out timestamptz, late_minutes integer, early_minutes integer, record_date date, shift_date date)
 LANGUAGE sql STABLE SET search_path TO 'public' AS $function$ SELECT * FROM private.attendance_desk_today() $function$;
REVOKE ALL ON FUNCTION public.attendance_desk_today() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attendance_desk_today() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.compute_payroll(_year integer, _month integer)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE t uuid := public.current_tenant_id(); s public.hr_settings; ms date; me date;
  u record; dd record; out jsonb := '[]'::jsonb;
  base int; allow int; dayrate numeric; scheduled int; present int; absent int; leave_paid int; leave_unpaid int; late int; early int; ot int; extra int;
  abs_d int; late_d int; early_d int; unpaid_d int; ot_p int; ps public.payslips;
BEGIN
  IF NOT public.hr_is_manager(t) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  IF _month < 1 OR _month > 12 THEN RAISE EXCEPTION 'hr_invalid_period'; END IF;
  s := public.hr_settings_for(t);
  ms := make_date(_year,_month,1); me := (ms + interval '1 month - 1 day')::date;
  FOR u IN SELECT DISTINCT ur.user_id, p.full_name FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
           WHERE ur.tenant_id=t AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer') ORDER BY p.full_name LOOP
    SELECT coalesce(base_salary,0), coalesce(allowances,0) INTO base, allow FROM public.staff_salaries WHERE tenant_id=t AND user_id=u.user_id;
    base := coalesce(base,0); allow := coalesce(allow,0);
    dayrate := base::numeric / GREATEST(s.working_days_per_month,1);
    scheduled:=0; present:=0; absent:=0; leave_paid:=0; leave_unpaid:=0;
    FOR dd IN SELECT sa.work_date,
        now() > ((sa.work_date + st.end_time + CASE WHEN st.end_time <= st.start_time THEN interval '1 day' ELSE interval '0' END) AT TIME ZONE s.timezone) AS ended,
        EXISTS (SELECT 1 FROM public.attendance_records ar WHERE ar.tenant_id=t AND ar.user_id=u.user_id AND ar.work_date=sa.work_date) AS came,
        (SELECT lr.leave_type FROM public.leave_requests lr WHERE lr.tenant_id=t AND lr.user_id=u.user_id AND lr.status='approved' AND sa.work_date BETWEEN lr.starts_on AND lr.ends_on LIMIT 1) AS lt
      FROM public.shift_assignments sa JOIN public.shift_templates st ON st.id=sa.template_id
      WHERE sa.tenant_id=t AND sa.user_id=u.user_id AND sa.work_date BETWEEN ms AND me LOOP
      scheduled := scheduled+1;
      IF dd.came THEN present:=present+1;
      ELSIF dd.lt = 'unpaid' THEN leave_unpaid:=leave_unpaid+1;
      ELSIF dd.lt IS NOT NULL THEN leave_paid:=leave_paid+1;
      ELSIF dd.ended THEN absent:=absent+1;
      END IF;
    END LOOP;
    extra := (SELECT count(*)::int FROM public.attendance_records ar WHERE ar.tenant_id=t AND ar.user_id=u.user_id AND ar.work_date BETWEEN ms AND me
       AND NOT EXISTS (SELECT 1 FROM public.shift_assignments sa2 WHERE sa2.tenant_id=t AND sa2.user_id=u.user_id AND sa2.work_date=ar.work_date));
    present := present + extra;
    SELECT coalesce(sum(late_minutes),0), coalesce(sum(early_minutes),0), coalesce(sum(overtime_minutes),0) INTO late, early, ot
      FROM public.attendance_records WHERE tenant_id=t AND user_id=u.user_id AND work_date BETWEEN ms AND me;
    abs_d := round(CASE WHEN s.absence_mode='fixed' THEN absent*s.absence_fixed ELSE absent*dayrate END);
    unpaid_d := round(leave_unpaid*dayrate);
    late_d := late*s.late_per_minute; early_d := early*s.early_per_minute;
    ot_p := round(ot::numeric/60*s.overtime_per_hour);
    SELECT * INTO ps FROM public.payslips WHERE tenant_id=t AND user_id=u.user_id AND year=_year AND month=_month;
    out := out || jsonb_build_object('user_id',u.user_id,'full_name',u.full_name,'base_salary',base,'allowances',allow,
      'scheduled_days',scheduled,'present_days',present,'unscheduled_days',extra,'absent_days',absent,'paid_leave_days',leave_paid,'unpaid_leave_days',leave_unpaid,
      'late_minutes',late,'early_minutes',early,'overtime_minutes',ot,
      'absence_deduction',abs_d,'unpaid_leave_deduction',unpaid_d,'late_deduction',late_d,'early_deduction',early_d,'overtime_pay',ot_p,
      'net_before_adjustment', base+allow+ot_p-abs_d-unpaid_d-late_d-early_d,
      'payslip', CASE WHEN ps.id IS NULL THEN NULL ELSE to_jsonb(ps) END);
  END LOOP;
  RETURN out;
END $function$;