
CREATE OR REPLACE FUNCTION public.enforce_staff_cap()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE selected_plan public.plans; used integer;
BEGIN
  IF NEW.tenant_id IS NULL OR NEW.role NOT IN ('tenant_admin','receptionist','shopkeeper','attendance_officer') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.tenant_id IS NOT DISTINCT FROM NEW.tenant_id AND OLD.user_id = NEW.user_id
     AND OLD.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer') THEN RETURN NEW; END IF;
  PERFORM 1 FROM public.tenants WHERE id = NEW.tenant_id FOR UPDATE;
  selected_plan := public.effective_plan(NEW.tenant_id);
  IF selected_plan.staff_cap IS NULL THEN RETURN NEW; END IF;
  SELECT count(DISTINCT user_id) INTO used FROM public.user_roles
  WHERE tenant_id = NEW.tenant_id AND role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer') AND user_id <> NEW.user_id;
  IF used >= selected_plan.staff_cap THEN RAISE EXCEPTION 'staff_cap_reached' USING DETAIL = 'limit=' || selected_plan.staff_cap; END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.clock_in()
 RETURNS attendance_records LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE t uuid := public.current_tenant_id(); s public.hr_settings; d date; rid uuid; r public.attendance_records;
BEGIN
  IF t IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=auth.uid() AND ur.tenant_id=t AND p.active AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer')) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  s := public.hr_settings_for(t); d := (now() AT TIME ZONE s.timezone)::date;
  IF EXISTS (SELECT 1 FROM public.attendance_records WHERE tenant_id=t AND user_id=auth.uid() AND work_date=d) THEN RAISE EXCEPTION 'hr_already_clocked_in'; END IF;
  INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in) VALUES (t,auth.uid(),d,now()) RETURNING id INTO rid;
  PERFORM public._hr_recompute(rid);
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $function$;

CREATE OR REPLACE FUNCTION public.is_attendance_desk(_t uuid DEFAULT public.current_tenant_id())
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT _t IS NOT NULL AND (public.hr_is_manager(_t) OR EXISTS (
  SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
  WHERE ur.user_id=auth.uid() AND ur.tenant_id=_t AND p.active AND ur.role IN ('tenant_admin','attendance_officer'))) $$;

-- Today's board for the attendance desk (today in tenant time zone only)
CREATE OR REPLACE FUNCTION public.attendance_desk_today()
 RETURNS TABLE(user_id uuid, full_name text, role text, work_date date, shift_name text, shift_start time, shift_end time, on_leave boolean,
   record_id uuid, clock_in timestamptz, clock_out timestamptz, late_minutes int, early_minutes int)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE t uuid := public.current_tenant_id(); d date;
BEGIN
  IF NOT public.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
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

CREATE OR REPLACE FUNCTION public.officer_clock(_user_id uuid, _kind text)
 RETURNS attendance_records LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE t uuid := public.current_tenant_id(); d date; rid uuid; r public.attendance_records;
BEGIN
  IF NOT public.is_attendance_desk(t) THEN RAISE EXCEPTION 'hr_not_allowed'; END IF;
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
  INSERT INTO public.audit_logs(tenant_id, actor_id, action, entity, entity_id, details)
  VALUES (t, auth.uid(), 'attendance_desk_clock_'||_kind, 'attendance_records', rid, jsonb_build_object('staff', _user_id, 'work_date', d));
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $$;

REVOKE ALL ON FUNCTION public.is_attendance_desk(uuid), public.attendance_desk_today(), public.officer_clock(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_attendance_desk(uuid), public.attendance_desk_today(), public.officer_clock(uuid,text) TO authenticated, service_role;
