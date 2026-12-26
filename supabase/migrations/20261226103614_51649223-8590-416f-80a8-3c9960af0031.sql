CREATE OR REPLACE FUNCTION private.guard_employee_attendance_paid_period()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  t uuid;
  local_date date;
  tz text;
BEGIN
  t := CASE WHEN TG_OP='DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END;
  -- Confirmed super-admin removal of this exact pool deletes its whole HR history.
  IF TG_OP='DELETE' AND public.super_admin_maintenance_allowed(t) THEN RETURN OLD; END IF;
  PERFORM 1 FROM public.tenants WHERE id=t FOR UPDATE;
  tz := (public.hr_settings_for(t)).timezone;
  IF TG_OP <> 'INSERT' THEN
    local_date := (OLD.device_recorded_at AT TIME ZONE tz)::date;
    IF EXISTS (
      SELECT 1 FROM public.staff_employee_payslips p
      WHERE p.tenant_id=OLD.tenant_id AND p.employee_id=OLD.employee_id
        AND p.year=EXTRACT(YEAR FROM local_date) AND p.month=EXTRACT(MONTH FROM local_date)
        AND p.status='paid'
    ) THEN RAISE EXCEPTION 'hr_period_paid'; END IF;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    local_date := (NEW.device_recorded_at AT TIME ZONE tz)::date;
    IF EXISTS (
      SELECT 1 FROM public.staff_employee_payslips p
      WHERE p.tenant_id=NEW.tenant_id AND p.employee_id=NEW.employee_id
        AND p.year=EXTRACT(YEAR FROM local_date) AND p.month=EXTRACT(MONTH FROM local_date)
        AND p.status='paid'
    ) THEN RAISE EXCEPTION 'hr_period_paid'; END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$function$;