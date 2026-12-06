CREATE OR REPLACE FUNCTION public.subscription_allows_writes(_tenant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE tenant_row public.tenants;
BEGIN
  IF _tenant_id IS NULL THEN RETURN true; END IF;
  SELECT * INTO tenant_row FROM public.tenants WHERE id = _tenant_id;
  IF NOT FOUND THEN RETURN false; END IF;
  RETURN tenant_row.paid_until IS NULL OR tenant_row.paid_until > now();
END $fn$;

REVOKE ALL ON FUNCTION public.subscription_allows_writes(uuid) FROM public, anon, authenticated;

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
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $fn$;

REVOKE ALL ON FUNCTION public.enforce_subscription_read_only() FROM public, anon, authenticated;

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.relname AS table_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND a.attname = 'tenant_id'
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND c.relname NOT IN (
        'tenants', 'tenant_wallets', 'wallet_ledger', 'wallet_topups',
        'coupon_redemptions', 'audit_logs', 'support_threads', 'support_messages',
        'super_admin_impersonations', 'system_notifications'
      )
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_subscription_read_only ON public.%I', r.table_name);
    EXECUTE format(
      'CREATE TRIGGER trg_subscription_read_only BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.enforce_subscription_read_only()',
      r.table_name
    );
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_tenant_self_read_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  IF OLD.paid_until IS NOT NULL
     AND OLD.paid_until <= now()
     AND NOT public.is_super_admin()
     AND coalesce(current_setting('app.plan_purchase', true), '') <> 'on' THEN
    RAISE EXCEPTION 'plan_expired_read_only';
  END IF;
  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.enforce_tenant_self_read_only() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS trg_subscription_read_only ON public.tenants;
CREATE TRIGGER trg_subscription_read_only
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.enforce_tenant_self_read_only();

CREATE OR REPLACE FUNCTION public.protect_tenant_plan_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $fn$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT public.is_super_admin()
     AND coalesce(current_setting('app.plan_purchase', true), '') <> 'on'
     AND (
       NEW.plan_id IS DISTINCT FROM OLD.plan_id
       OR NEW.plan_tier IS DISTINCT FROM OLD.plan_tier
       OR NEW.customer_cap IS DISTINCT FROM OLD.customer_cap
       OR NEW.staff_cap IS DISTINCT FROM OLD.staff_cap
       OR NEW.monthly_fee IS DISTINCT FROM OLD.monthly_fee
       OR NEW.paid_until IS DISTINCT FROM OLD.paid_until
     ) THEN
    RAISE EXCEPTION 'plan_change_not_authorized';
  END IF;
  RETURN NEW;
END $fn$;

REVOKE ALL ON FUNCTION public.protect_tenant_plan_fields() FROM public, anon, authenticated;

DROP FUNCTION IF EXISTS public.tenant_billing_overview();
DROP FUNCTION IF EXISTS public.purchase_plan(uuid, text);

CREATE OR REPLACE FUNCTION public.tenant_billing_overview_for(_tenant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  tenant_row public.tenants;
  selected_plan public.plans;
  current_plan public.plans;
  wallet_balance integer := 0;
  wallet_currency text := 'AFN';
  is_expired boolean;
BEGIN
  SELECT * INTO tenant_row FROM public.tenants WHERE id = _tenant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'tenant_not_found'; END IF;
  selected_plan := public.effective_plan(_tenant_id);
  IF tenant_row.plan_id IS NOT NULL THEN
    SELECT * INTO current_plan FROM public.plans WHERE id = tenant_row.plan_id;
  END IF;
  SELECT balance, currency INTO wallet_balance, wallet_currency
  FROM public.tenant_wallets WHERE tenant_id = _tenant_id;
  is_expired := tenant_row.paid_until IS NOT NULL AND tenant_row.paid_until <= now();

  RETURN jsonb_build_object(
    'tenant_id', _tenant_id,
    'plan_id', tenant_row.plan_id,
    'plan_code', coalesce(current_plan.code, 'free'),
    'plan_name', coalesce(current_plan.name, 'Free'),
    'paid_until', tenant_row.paid_until,
    'expired', is_expired,
    'read_only', is_expired,
    'effective_plan_id', selected_plan.id,
    'effective_plan_code', selected_plan.code,
    'effective_plan_name', selected_plan.name,
    'customer_cap', selected_plan.customer_cap,
    'staff_cap', selected_plan.staff_cap,
    'customers_used', (SELECT count(*)::int FROM public.customers WHERE tenant_id = _tenant_id AND status = 'active'),
    'staff_used', (SELECT count(DISTINCT user_id)::int FROM public.user_roles WHERE tenant_id = _tenant_id AND role IN ('tenant_admin','receptionist','shopkeeper')),
    'features', CASE WHEN is_expired THEN coalesce(current_plan.features, '{}'::jsonb) ELSE coalesce(selected_plan.features, '{}'::jsonb) END,
    'effective_features', coalesce(selected_plan.features, '{}'::jsonb),
    'wallet_balance', coalesce(wallet_balance, 0),
    'currency', coalesce(wallet_currency, 'AFN')
  );
END $fn$;

REVOKE ALL ON FUNCTION public.tenant_billing_overview_for(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tenant_billing_overview_for(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public._purchase_plan_for(
  _tenant_id uuid,
  _user_id uuid,
  _plan_id uuid,
  _period text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  tenant_row public.tenants;
  selected_plan public.plans;
  amount integer;
  balance integer := 0;
  new_balance integer;
  starts_from timestamptz;
  new_paid_until timestamptz;
  ledger_id uuid;
BEGIN
  IF _tenant_id IS NULL OR _user_id IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF _period NOT IN ('monthly','annual') THEN RAISE EXCEPTION 'invalid_billing_period'; END IF;

  SELECT * INTO tenant_row FROM public.tenants WHERE id = _tenant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'tenant_not_found'; END IF;

  SELECT * INTO selected_plan
  FROM public.plans
  WHERE id = _plan_id AND (archived_at IS NULL OR id = tenant_row.plan_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'plan_not_available'; END IF;

  IF selected_plan.monthly_fee < 0 OR selected_plan.annual_free_months NOT BETWEEN 0 AND 11 THEN
    RAISE EXCEPTION 'invalid_plan_pricing';
  END IF;

  amount := CASE
    WHEN _period = 'annual' THEN selected_plan.monthly_fee * (12 - selected_plan.annual_free_months)
    ELSE selected_plan.monthly_fee
  END;

  IF amount > 0 THEN
    INSERT INTO public.tenant_wallets(tenant_id, balance)
    VALUES (_tenant_id, 0)
    ON CONFLICT (tenant_id) DO NOTHING;

    SELECT w.balance INTO balance FROM public.tenant_wallets w WHERE w.tenant_id = _tenant_id FOR UPDATE;
    IF balance < amount THEN RAISE EXCEPTION 'insufficient_wallet_balance'; END IF;

    ledger_id := public._wallet_write(
      _tenant_id,
      'plan_purchase',
      -amount,
      selected_plan.id,
      'Plan ' || selected_plan.code || ' (' || _period || ')',
      NULL
    );
  ELSE
    SELECT w.balance INTO balance FROM public.tenant_wallets w WHERE w.tenant_id = _tenant_id;
    new_balance := coalesce(balance, 0);
  END IF;

  IF selected_plan.monthly_fee = 0 OR selected_plan.code = 'free' THEN
    new_paid_until := NULL;
  ELSE
    starts_from := CASE
      WHEN tenant_row.plan_id = selected_plan.id AND tenant_row.paid_until > now()
        THEN tenant_row.paid_until
      ELSE now()
    END;
    new_paid_until := starts_from + CASE WHEN _period = 'annual' THEN interval '1 year' ELSE interval '1 month' END;
  END IF;

  PERFORM set_config('app.plan_purchase', 'on', true);
  UPDATE public.tenants
  SET plan_id = selected_plan.id,
      customer_cap = selected_plan.customer_cap,
      staff_cap = selected_plan.staff_cap,
      monthly_fee = selected_plan.monthly_fee,
      paid_until = new_paid_until,
      status = CASE WHEN status = 'suspended' THEN 'active'::public.tenant_status ELSE status END
  WHERE id = _tenant_id;

  IF new_balance IS NULL THEN
    SELECT w.balance INTO new_balance FROM public.tenant_wallets w WHERE w.tenant_id = _tenant_id;
  END IF;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (
    _tenant_id,
    _user_id,
    'plan_purchased',
    'billing',
    jsonb_build_object(
      'plan_id', selected_plan.id,
      'plan_code', selected_plan.code,
      'period', _period,
      'amount', amount,
      'paid_until', new_paid_until,
      'ledger_id', ledger_id
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'plan_id', selected_plan.id,
    'plan_code', selected_plan.code,
    'period', _period,
    'amount', amount,
    'paid_until', new_paid_until,
    'wallet_balance', coalesce(new_balance, 0),
    'ledger_id', ledger_id
  );
END $fn$;

REVOKE ALL ON FUNCTION public._purchase_plan_for(uuid,uuid,uuid,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._purchase_plan_for(uuid,uuid,uuid,text) TO service_role;

REVOKE ALL ON FUNCTION public.admin_set_tenant_plan(uuid,uuid,timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_tenant_plan(uuid,uuid,timestamptz) TO service_role;
