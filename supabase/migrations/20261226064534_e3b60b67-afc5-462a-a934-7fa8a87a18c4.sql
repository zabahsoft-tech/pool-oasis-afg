ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS trial_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS trial_days integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS trial_plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS trial_after text NOT NULL DEFAULT 'locked';

ALTER TABLE public.platform_settings
  ADD CONSTRAINT platform_settings_trial_days_chk CHECK (trial_days BETWEEN 1 AND 365),
  ADD CONSTRAINT platform_settings_trial_after_chk CHECK (trial_after IN ('locked','free'));

CREATE INDEX IF NOT EXISTS platform_settings_trial_plan_idx ON public.platform_settings(trial_plan_id);

-- New pools: trial only while enabled, for the configured length.
CREATE OR REPLACE FUNCTION public.initialize_pool_trial()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE enabled boolean; days integer;
BEGIN
 IF TG_OP='INSERT' THEN
  SELECT trial_enabled, trial_days INTO enabled, days FROM public.platform_settings WHERE id=1;
  IF coalesce(enabled,true) THEN
   NEW.trial_started_at:=statement_timestamp();
   NEW.trial_ends_at:=NEW.trial_started_at+make_interval(days=>coalesce(days,30));
  ELSE
   NEW.trial_started_at:=NULL;NEW.trial_ends_at:=NULL;
  END IF;
 ELSIF NEW.trial_started_at IS DISTINCT FROM OLD.trial_started_at OR NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at THEN
  RAISE EXCEPTION 'trial_dates_immutable';
 END IF;
 RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.effective_plan(_tenant_id uuid)
 RETURNS plans
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  tenant_row public.tenants;
  selected_plan public.plans;
  bought public.plans;
  trial_plan uuid;
BEGIN
  SELECT * INTO tenant_row FROM public.tenants WHERE id = _tenant_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF tenant_row.trial_ends_at>now() THEN
   SELECT trial_plan_id INTO trial_plan FROM public.platform_settings WHERE id=1;
   IF trial_plan IS NOT NULL THEN
    SELECT * INTO selected_plan FROM public.plans WHERE id=trial_plan;
    IF selected_plan.id IS NOT NULL THEN
     -- A plan bought during the trial is never worse than the trial itself.
     IF tenant_row.plan_id IS NOT NULL AND tenant_row.paid_until>now() THEN
      SELECT * INTO bought FROM public.plans WHERE id=tenant_row.plan_id;
      IF bought.monthly_fee>selected_plan.monthly_fee THEN RETURN bought; END IF;
     END IF;
     selected_plan.name:='Trial';
     RETURN selected_plan;
    END IF;
   END IF;
   -- full_pool_trial_v1: presentation/entitlements only, never changes stored prices.
   SELECT * INTO selected_plan FROM public.plans ORDER BY monthly_fee DESC,id LIMIT 1;
   selected_plan.code:='enterprise';selected_plan.name:='Trial';
   selected_plan.customer_cap:=NULL;selected_plan.staff_cap:=NULL;
   SELECT coalesce(jsonb_object_agg(key,true),'{}'::jsonb) INTO selected_plan.features
    FROM (SELECT DISTINCT jsonb_object_keys(features) AS key FROM public.plans) keys;
   RETURN selected_plan;
  END IF;

  IF tenant_row.plan_id IS NOT NULL
     AND (tenant_row.paid_until IS NULL OR tenant_row.paid_until > now()) THEN
    SELECT * INTO selected_plan FROM public.plans WHERE id = tenant_row.plan_id;
    IF FOUND THEN RETURN selected_plan; END IF;
  END IF;

  SELECT * INTO selected_plan
  FROM public.plans
  WHERE code = 'free' AND is_default
  LIMIT 1;
  RETURN selected_plan;
END $function$;

CREATE OR REPLACE FUNCTION public.subscription_allows_writes(_tenant_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE tenant public.tenants; after_trial text;
BEGIN
 IF _tenant_id IS NULL THEN RETURN true;END IF;
 SELECT * INTO tenant FROM public.tenants WHERE id=_tenant_id;
 IF NOT FOUND THEN RETURN false;END IF;
 IF tenant.trial_ends_at IS NULL THEN RETURN tenant.paid_until IS NULL OR tenant.paid_until>now();END IF;
 IF tenant.trial_ends_at>now() THEN RETURN true;END IF;
 SELECT trial_after INTO after_trial FROM public.platform_settings WHERE id=1;
 IF after_trial='free' THEN RETURN tenant.paid_until IS NULL OR tenant.paid_until>now();END IF;
 RETURN coalesce(tenant.paid_until>now() AND EXISTS(SELECT 1 FROM public.plans WHERE id=tenant.plan_id AND monthly_fee>0),false);
END $function$;

CREATE OR REPLACE FUNCTION public.tenant_billing_overview_for(_tenant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE tenant public.tenants; purchased public.plans; ep public.plans; result jsonb; trial boolean; locked boolean; after_trial text;
BEGIN
 result:=public.tenant_billing_overview_without_trial(_tenant_id);
 SELECT * INTO tenant FROM public.tenants WHERE id=_tenant_id;
 SELECT * INTO purchased FROM public.plans WHERE id=tenant.plan_id;
 SELECT trial_after INTO after_trial FROM public.platform_settings WHERE id=1;
 trial:=coalesce(tenant.trial_ends_at>now(),false);locked:=NOT coalesce(public.subscription_allows_writes(_tenant_id),false);
 IF trial THEN ep:=public.effective_plan(_tenant_id); END IF;
 RETURN result||jsonb_build_object('trial_started_at',tenant.trial_started_at,'trial_ends_at',tenant.trial_ends_at,'trial_active',trial,
  'trial_plan_code',CASE WHEN trial THEN ep.code END,'after_trial',coalesce(after_trial,'locked'),
  'server_now',now(),'workspace_locked',locked,'read_only',locked,'expired',locked,
  'has_paid_plan',coalesce(purchased.monthly_fee>0 AND tenant.paid_until>now(),false),
  'purchased_features',coalesce(purchased.features,'{}'::jsonb),'purchased_customer_cap',purchased.customer_cap,'purchased_staff_cap',purchased.staff_cap,
  'features',CASE WHEN trial THEN ep.features ELSE coalesce(purchased.features,result->'features') END,
  'customer_cap',CASE WHEN trial THEN ep.customer_cap ELSE (result->>'customer_cap')::integer END,
  'staff_cap',CASE WHEN trial THEN ep.staff_cap ELSE (result->>'staff_cap')::integer END);
END $function$;

-- Readable by everyone (web and desktop apps): the current trial offer.
CREATE OR REPLACE FUNCTION public.get_trial_settings()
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
REVOKE ALL ON FUNCTION public.get_trial_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_trial_settings() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_trial_settings(_enabled boolean, _days integer, _plan_id uuid, _after text)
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
  before := public.get_trial_settings();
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
          jsonb_build_object('before', before, 'after', public.get_trial_settings()));
  RETURN public.get_trial_settings();
END $function$;
REVOKE ALL ON FUNCTION public.set_trial_settings(boolean, integer, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_trial_settings(boolean, integer, uuid, text) TO authenticated, service_role;