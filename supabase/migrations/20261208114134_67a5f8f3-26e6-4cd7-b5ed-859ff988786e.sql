
ALTER FUNCTION public.is_attendance_desk(uuid) SET SCHEMA private;
ALTER FUNCTION public.attendance_desk_today() SET SCHEMA private;
ALTER FUNCTION public.officer_clock(uuid,text) SET SCHEMA private;
ALTER FUNCTION private.attendance_desk_today() SET search_path TO 'public','private';
ALTER FUNCTION private.officer_clock(uuid,text) SET search_path TO 'public','private';

CREATE OR REPLACE FUNCTION private.officer_clock(_user_id uuid, _kind text)
 RETURNS public.attendance_records LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','private'
AS $$
DECLARE t uuid := public.current_tenant_id(); d date; rid uuid; r public.attendance_records;
BEGIN
  IF NOT private.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  IF _kind NOT IN ('in','out') THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=_user_id AND ur.tenant_id=t AND p.active
     AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer')) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  PERFORM 1 FROM public.tenants WHERE id=t FOR UPDATE;
  d := (now() AT TIME ZONE (public.hr_settings_for(t)).timezone)::date;
  IF _kind='in' THEN
    IF EXISTS (SELECT 1 FROM public.attendance_records WHERE tenant_id=t AND user_id=_user_id AND work_date=d) THEN RAISE EXCEPTION 'hr_already_clocked_in'; END IF;
    INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in) VALUES (t,_user_id,d,now()) RETURNING id INTO rid;
  ELSE
    SELECT id INTO rid FROM public.attendance_records WHERE tenant_id=t AND user_id=_user_id AND work_date=d AND clock_out IS NULL FOR UPDATE;
    IF rid IS NULL THEN RAISE EXCEPTION 'hr_not_clocked_in'; END IF;
    UPDATE public.attendance_records SET clock_out=now() WHERE id=rid;
  END IF;
  PERFORM public._hr_recompute(rid);
  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (t, auth.uid(), 'attendance_desk_clock_'||_kind, 'hr', jsonb_build_object('record', rid, 'staff', _user_id, 'work_date', d));
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $$;

CREATE OR REPLACE FUNCTION private.attendance_desk_today()
 RETURNS TABLE(user_id uuid, full_name text, role text, work_date date, shift_name text, shift_start time, shift_end time, on_leave boolean,
   record_id uuid, clock_in timestamptz, clock_out timestamptz, late_minutes int, early_minutes int)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public','private'
AS $$
DECLARE t uuid := public.current_tenant_id(); d date;
BEGIN
  IF NOT private.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
  d := (now() AT TIME ZONE (public.hr_settings_for(t)).timezone)::date;
  RETURN QUERY
  SELECT s.user_id, p.full_name, s.role, d, st.name, st.start_time, st.end_time,
    EXISTS (SELECT 1 FROM public.leave_requests l WHERE l.tenant_id=t AND l.user_id=s.user_id AND l.status='approved' AND l.starts_on<=d AND l.ends_on>=d),
    a.id, a.clock_in, a.clock_out, a.late_minutes, a.early_minutes
  FROM (SELECT DISTINCT ON (ur.user_id) ur.user_id, ur.role::text AS role FROM public.user_roles ur
        WHERE ur.tenant_id=t AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer') ORDER BY ur.user_id, ur.role) s
  JOIN public.profiles p ON p.id=s.user_id AND p.active
  LEFT JOIN public.shift_assignments sa ON sa.tenant_id=t AND sa.user_id=s.user_id AND sa.work_date=d
  LEFT JOIN public.shift_templates st ON st.id=sa.template_id
  LEFT JOIN public.attendance_records a ON a.tenant_id=t AND a.user_id=s.user_id AND a.work_date=d
  ORDER BY p.full_name;
END $$;

REVOKE ALL ON FUNCTION private.is_attendance_desk(uuid), private.attendance_desk_today(), private.officer_clock(uuid,text) FROM public, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_attendance_desk(uuid), private.attendance_desk_today(), private.officer_clock(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.attendance_desk_today()
 RETURNS TABLE(user_id uuid, full_name text, role text, work_date date, shift_name text, shift_start time, shift_end time, on_leave boolean,
   record_id uuid, clock_in timestamptz, clock_out timestamptz, late_minutes int, early_minutes int)
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public'
AS $$ SELECT * FROM private.attendance_desk_today() $$;
CREATE OR REPLACE FUNCTION public.officer_clock(_user_id uuid, _kind text)
 RETURNS public.attendance_records LANGUAGE sql SECURITY INVOKER SET search_path TO 'public'
AS $$ SELECT * FROM private.officer_clock(_user_id, _kind) $$;
REVOKE ALL ON FUNCTION public.attendance_desk_today(), public.officer_clock(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.attendance_desk_today(), public.officer_clock(uuid,text) TO authenticated, service_role;
