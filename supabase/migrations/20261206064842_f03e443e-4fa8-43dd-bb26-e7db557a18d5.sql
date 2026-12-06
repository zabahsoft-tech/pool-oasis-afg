CREATE OR REPLACE FUNCTION public.enforce_subscription_read_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE tid uuid;
BEGIN
  tid := CASE WHEN TG_OP = 'DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END;
  IF NOT public.subscription_allows_writes(tid) THEN
    RAISE EXCEPTION 'plan_expired_read_only';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.enforce_subscription_read_only() FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_tenant_plan(
  _tenant_id uuid,
  _plan_id uuid,
  _paid_until timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE selected_plan public.plans;
BEGIN
  -- Only service_role can execute this internal billing RPC. The edge function
  -- verifies the caller is a super admin before invoking it.
  SELECT * INTO selected_plan FROM public.plans WHERE id = _plan_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'plan_not_found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = _tenant_id) THEN
    RAISE EXCEPTION 'tenant_not_found';
  END IF;

  PERFORM set_config('app.plan_purchase', 'on', true);
  UPDATE public.tenants
  SET plan_id = selected_plan.id,
      customer_cap = selected_plan.customer_cap,
      staff_cap = selected_plan.staff_cap,
      monthly_fee = selected_plan.monthly_fee,
      paid_until = CASE WHEN selected_plan.monthly_fee = 0 THEN NULL ELSE _paid_until END
  WHERE id = _tenant_id;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (_tenant_id, NULL, 'plan_assigned', 'billing', jsonb_build_object(
    'plan_id', selected_plan.id, 'plan_code', selected_plan.code, 'paid_until', _paid_until
  ));

  RETURN jsonb_build_object('ok', true, 'plan_id', selected_plan.id, 'paid_until', _paid_until);
END $fn$;

REVOKE ALL ON FUNCTION public.admin_set_tenant_plan(uuid,uuid,timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_tenant_plan(uuid,uuid,timestamptz) TO service_role;
