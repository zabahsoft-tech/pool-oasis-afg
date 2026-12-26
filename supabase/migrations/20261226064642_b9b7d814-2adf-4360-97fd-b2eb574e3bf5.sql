CREATE OR REPLACE FUNCTION private.get_trial_settings()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'trial_enabled', s.trial_enabled,
    'trial_days', s.trial_days,
    'trial_plan_id', p.id,
    'trial_plan_code', p.code,
    'trial_plan_name', p.name,
    'trial_full_access', p.id IS NULL,
    'after_trial', s.trial_after,
    'updated_at', s.updated_at
  ) FROM public.platform_settings s LEFT JOIN public.plans p ON p.id = s.trial_plan_id
  WHERE s.id = 1;
$function$;

CREATE OR REPLACE FUNCTION private.set_trial_settings(_enabled boolean, _days integer, _plan_id uuid, _after text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE before jsonb;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF _days IS NULL OR _days < 1 OR _days > 365 THEN RAISE EXCEPTION 'invalid_trial_days'; END IF;
  IF _after IS NULL OR _after NOT IN ('locked','free') THEN RAISE EXCEPTION 'invalid_trial_after'; END IF;
  IF _plan_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.plans WHERE id = _plan_id AND archived_at IS NULL) THEN
    RAISE EXCEPTION 'plan_not_found';
  END IF;
  before := private.get_trial_settings();
  UPDATE public.platform_settings
     SET trial_enabled = coalesce(_enabled, false),
         trial_days = _days,
         trial_plan_id = _plan_id,
         trial_after = _after,
         updated_by = auth.uid(),
         updated_at = now()
   WHERE id = 1;
  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (null, auth.uid(), 'trial_settings_changed', 'platform_settings',
          jsonb_build_object('before', before, 'after', private.get_trial_settings()));
  RETURN private.get_trial_settings();
END $function$;

REVOKE ALL ON FUNCTION private.get_trial_settings() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.set_trial_settings(boolean, integer, uuid, text) FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon;
GRANT EXECUTE ON FUNCTION private.get_trial_settings() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.set_trial_settings(boolean, integer, uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_trial_settings()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public'
AS $function$ SELECT private.get_trial_settings(); $function$;

CREATE OR REPLACE FUNCTION public.set_trial_settings(_enabled boolean, _days integer, _plan_id uuid, _after text)
 RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path TO 'public'
AS $function$ SELECT private.set_trial_settings(_enabled, _days, _plan_id, _after); $function$;