CREATE OR REPLACE FUNCTION public._hr_recompute(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE r public.attendance_records; s public.hr_settings; st public.shift_templates; a uuid; ss timestamptz; se timestamptz;
BEGIN
  SELECT * INTO r FROM public.attendance_records WHERE id=_id;
  s := public.hr_settings_for(r.tenant_id);
  SELECT sa.id INTO a FROM public.shift_assignments sa WHERE sa.tenant_id=r.tenant_id AND sa.user_id=r.user_id AND sa.work_date=r.work_date;
  IF a IS NULL THEN UPDATE public.attendance_records SET assignment_id=NULL, late_minutes=0, early_minutes=0, overtime_minutes=0 WHERE id=_id; RETURN; END IF;
  SELECT st2.* INTO st FROM public.shift_assignments sa JOIN public.shift_templates st2 ON st2.id=sa.template_id WHERE sa.id=a;
  ss := (r.work_date + st.start_time) AT TIME ZONE s.timezone;
  se := (r.work_date + st.end_time + CASE WHEN st.end_time <= st.start_time THEN interval '1 day' ELSE interval '0' END) AT TIME ZONE s.timezone;
  UPDATE public.attendance_records SET assignment_id=a,
    late_minutes = GREATEST(0, (EXTRACT(EPOCH FROM (r.clock_in - ss))/60)::int - s.grace_minutes),
    early_minutes = CASE WHEN r.clock_out IS NULL THEN 0 ELSE GREATEST(0, (EXTRACT(EPOCH FROM (se - r.clock_out))/60)::int) END,
    overtime_minutes = CASE WHEN r.clock_out IS NULL THEN 0 ELSE GREATEST(0, (EXTRACT(EPOCH FROM (r.clock_out - se))/60)::int) END
  WHERE id=_id;
END $function$;

CREATE OR REPLACE FUNCTION public.clock_in() RETURNS attendance_records
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE t uuid := public.current_tenant_id(); s public.hr_settings; d date; rid uuid; r public.attendance_records;
BEGIN
  IF t IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=auth.uid() AND ur.tenant_id=t AND p.active AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer')) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  s := public.hr_settings_for(t); d := (now() AT TIME ZONE s.timezone)::date;
  IF EXISTS (SELECT 1 FROM public.attendance_records WHERE tenant_id=t AND user_id=auth.uid() AND (work_date=d OR (clock_out IS NULL AND clock_in > now()-interval '20 hours'))) THEN RAISE EXCEPTION 'hr_already_clocked_in'; END IF;
  INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in) VALUES (t,auth.uid(),d,now()) RETURNING id INTO rid;
  PERFORM public._hr_recompute(rid);
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.clock_out() RETURNS attendance_records
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE t uuid := public.current_tenant_id(); rid uuid; r public.attendance_records;
BEGIN
  SELECT id INTO rid FROM public.attendance_records WHERE tenant_id=t AND user_id=auth.uid() AND clock_out IS NULL AND clock_in > now()-interval '20 hours' ORDER BY clock_in DESC LIMIT 1 FOR UPDATE;
  IF rid IS NULL THEN RAISE EXCEPTION 'hr_not_clocked_in'; END IF;
  UPDATE public.attendance_records SET clock_out=now() WHERE id=rid;
  PERFORM public._hr_recompute(rid);
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION private.officer_clock(_user_id uuid, _kind text) RETURNS public.attendance_records
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','private' AS $function$
DECLARE t uuid := public.current_tenant_id(); d date; rid uuid; r public.attendance_records;
BEGIN
  IF NOT private.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  IF _kind NOT IN ('in','out') THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  IF _user_id = auth.uid() AND NOT public.hr_is_manager(t) THEN NULL; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=_user_id AND ur.tenant_id=t AND p.active
     AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer')) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  PERFORM 1 FROM public.tenants WHERE id=t FOR UPDATE;
  d := (now() AT TIME ZONE (public.hr_settings_for(t)).timezone)::date;
  IF _kind='in' THEN
    IF EXISTS (SELECT 1 FROM public.attendance_records WHERE tenant_id=t AND user_id=_user_id AND (work_date=d OR (clock_out IS NULL AND clock_in > now()-interval '20 hours'))) THEN RAISE EXCEPTION 'hr_already_clocked_in'; END IF;
    INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in) VALUES (t,_user_id,d,now()) RETURNING id INTO rid;
  ELSE
    SELECT id INTO rid FROM public.attendance_records WHERE tenant_id=t AND user_id=_user_id AND clock_out IS NULL AND clock_in > now()-interval '20 hours' ORDER BY clock_in DESC LIMIT 1 FOR UPDATE;
    IF rid IS NULL THEN RAISE EXCEPTION 'hr_not_clocked_in'; END IF;
    UPDATE public.attendance_records SET clock_out=now() WHERE id=rid;
  END IF;
  PERFORM public._hr_recompute(rid);
  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (t, auth.uid(), 'attendance_desk_clock_'||_kind, 'hr', jsonb_build_object('record', rid, 'staff', _user_id, 'work_date', d));
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $function$;

DROP FUNCTION public.attendance_desk_today();
DROP FUNCTION private.attendance_desk_today();
CREATE FUNCTION private.attendance_desk_today()
 RETURNS TABLE(user_id uuid, full_name text, role text, work_date date, shift_name text, shift_start time, shift_end time, on_leave boolean,
   record_id uuid, clock_in timestamptz, clock_out timestamptz, late_minutes int, early_minutes int, record_date date)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public','private' AS $function$
DECLARE t uuid := public.current_tenant_id(); d date;
BEGIN
  IF NOT private.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  d := (now() AT TIME ZONE (public.hr_settings_for(t)).timezone)::date;
  RETURN QUERY
  SELECT s.user_id, p.full_name, s.role, d, st.name, st.start_time, st.end_time,
    EXISTS (SELECT 1 FROM public.leave_requests l WHERE l.tenant_id=t AND l.user_id=s.user_id AND l.status='approved' AND l.starts_on<=d AND l.ends_on>=d),
    a.id, a.clock_in, a.clock_out, a.late_minutes, a.early_minutes, a.work_date
  FROM (SELECT DISTINCT ON (ur.user_id) ur.user_id, ur.role::text AS role FROM public.user_roles ur
        WHERE ur.tenant_id=t AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer') ORDER BY ur.user_id, ur.role) s
  JOIN public.profiles p ON p.id=s.user_id AND p.active
  LEFT JOIN public.shift_assignments sa ON sa.tenant_id=t AND sa.user_id=s.user_id AND sa.work_date=d
  LEFT JOIN public.shift_templates st ON st.id=sa.template_id
  LEFT JOIN LATERAL (SELECT ar.* FROM public.attendance_records ar WHERE ar.tenant_id=t AND ar.user_id=s.user_id
      AND (ar.work_date=d OR (ar.work_date=d-1 AND ar.clock_out IS NULL AND ar.clock_in > now()-interval '20 hours'))
      ORDER BY ar.work_date DESC LIMIT 1) a ON true
  ORDER BY p.full_name;
END $function$;
CREATE FUNCTION public.attendance_desk_today()
 RETURNS TABLE(user_id uuid, full_name text, role text, work_date date, shift_name text, shift_start time, shift_end time, on_leave boolean,
   record_id uuid, clock_in timestamptz, clock_out timestamptz, late_minutes int, early_minutes int, record_date date)
 LANGUAGE sql STABLE SET search_path TO 'public' AS $function$ SELECT * FROM private.attendance_desk_today() $function$;
REVOKE ALL ON FUNCTION private.attendance_desk_today(), public.attendance_desk_today() FROM public, anon;
GRANT EXECUTE ON FUNCTION private.attendance_desk_today(), public.attendance_desk_today() TO authenticated, service_role;

-- forgotten clock-outs for managers
CREATE OR REPLACE FUNCTION public.attendance_missing_clockouts()
 RETURNS TABLE(record_id uuid, user_id uuid, full_name text, work_date date, clock_in timestamptz)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE t uuid := public.current_tenant_id();
BEGIN
  IF NOT public.hr_is_manager(t) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  RETURN QUERY SELECT a.id, a.user_id, p.full_name, a.work_date, a.clock_in
    FROM public.attendance_records a JOIN public.profiles p ON p.id=a.user_id
    WHERE a.tenant_id=t AND a.clock_out IS NULL AND a.clock_in <= now()-interval '20 hours'
    ORDER BY a.work_date DESC LIMIT 100;
END $function$;
REVOKE ALL ON FUNCTION public.attendance_missing_clockouts() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.attendance_missing_clockouts() TO authenticated, service_role;

-- payroll: count unscheduled worked days as present
DO $$ DECLARE d text; BEGIN
  d := pg_get_functiondef('public.compute_payroll(int,int)'::regprocedure);
  d := replace(d, '    SELECT coalesce(sum(late_minutes),0)',
    '    present := present + (SELECT count(*)::int FROM public.attendance_records ar WHERE ar.tenant_id=t AND ar.user_id=u.user_id AND ar.work_date BETWEEN ms AND me
       AND NOT EXISTS (SELECT 1 FROM public.shift_assignments sa2 WHERE sa2.tenant_id=t AND sa2.user_id=u.user_id AND sa2.work_date=ar.work_date));
    SELECT coalesce(sum(late_minutes),0)');
  IF position('sa2.work_date' in d) = 0 THEN RAISE EXCEPTION 'payroll patch failed'; END IF;
  EXECUTE d;
END $$;

DROP POLICY shift_asg_write ON public.shift_assignments;
CREATE POLICY shift_asg_write ON public.shift_assignments FOR ALL TO authenticated USING (public.hr_is_manager(tenant_id))
 WITH CHECK (public.hr_is_manager(tenant_id) AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = shift_assignments.user_id AND ur.tenant_id = shift_assignments.tenant_id AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer'))
   AND EXISTS (SELECT 1 FROM public.shift_templates st WHERE st.id = template_id AND st.tenant_id = shift_assignments.tenant_id));