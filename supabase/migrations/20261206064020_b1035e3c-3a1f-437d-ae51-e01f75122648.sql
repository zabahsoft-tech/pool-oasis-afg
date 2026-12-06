ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS annual_free_months integer NOT NULL DEFAULT 2;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS paid_until timestamptz;

UPDATE public.plans SET annual_free_months = 2 WHERE annual_free_months IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plans_annual_free_months_valid') THEN
    ALTER TABLE public.plans
      ADD CONSTRAINT plans_annual_free_months_valid CHECK (annual_free_months BETWEEN 0 AND 11);
  END IF;
END $$;

UPDATE public.tenants t
SET plan_id = p.id
FROM public.plans p
WHERE t.plan_id IS NULL AND p.code = 'free' AND p.is_default;

UPDATE public.tenants t
SET customer_cap = p.customer_cap,
    staff_cap = p.staff_cap,
    monthly_fee = p.monthly_fee
FROM public.plans p
WHERE p.id = t.plan_id;

CREATE OR REPLACE FUNCTION public.tenants_sync_plan_tier()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE selected_plan public.plans;
BEGIN
  IF NEW.plan_id IS NULL THEN
    SELECT * INTO selected_plan FROM public.plans WHERE code = 'free' AND is_default LIMIT 1;
    IF FOUND THEN NEW.plan_id := selected_plan.id; END IF;
  ELSE
    SELECT * INTO selected_plan FROM public.plans WHERE id = NEW.plan_id;
  END IF;

  IF selected_plan.id IS NOT NULL THEN
    IF selected_plan.code IN ('free','pro','enterprise') THEN
      NEW.plan_tier := selected_plan.code::public.plan_tier;
    END IF;
    NEW.customer_cap := selected_plan.customer_cap;
    NEW.staff_cap := selected_plan.staff_cap;
    NEW.monthly_fee := selected_plan.monthly_fee;
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS trg_tenants_sync_plan_tier ON public.tenants;
CREATE TRIGGER trg_tenants_sync_plan_tier
  BEFORE INSERT OR UPDATE OF plan_id ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.tenants_sync_plan_tier();

CREATE OR REPLACE FUNCTION public.effective_plan(_tenant_id uuid)
RETURNS public.plans
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  tenant_row public.tenants;
  selected_plan public.plans;
BEGIN
  SELECT * INTO tenant_row FROM public.tenants WHERE id = _tenant_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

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
END $fn$;

REVOKE ALL ON FUNCTION public.effective_plan(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.has_feature(_key text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  tid uuid := public.current_tenant_id();
  selected_plan public.plans;
BEGIN
  IF tid IS NULL THEN RETURN true; END IF;
  selected_plan := public.effective_plan(tid);
  IF selected_plan.id IS NULL THEN RETURN false; END IF;
  RETURN coalesce((selected_plan.features ->> _key)::boolean, true);
END $fn$;

REVOKE ALL ON FUNCTION public.has_feature(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_feature(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_feature_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  feature_key text := TG_ARGV[0];
  selected_plan public.plans;
BEGIN
  selected_plan := public.effective_plan(NEW.tenant_id);
  IF selected_plan.id IS NULL OR NOT coalesce((selected_plan.features ->> feature_key)::boolean, true) THEN
    RAISE EXCEPTION 'feature_locked:%', feature_key;
  END IF;
  RETURN NEW;
END $fn$;

CREATE OR REPLACE FUNCTION public.enforce_staff_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  selected_plan public.plans;
  used integer;
BEGIN
  IF NEW.tenant_id IS NULL OR NEW.role NOT IN ('tenant_admin','receptionist','shopkeeper') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND OLD.tenant_id IS NOT DISTINCT FROM NEW.tenant_id
     AND OLD.user_id = NEW.user_id
     AND OLD.role IN ('tenant_admin','receptionist','shopkeeper') THEN
    RETURN NEW;
  END IF;

  PERFORM 1 FROM public.tenants WHERE id = NEW.tenant_id FOR UPDATE;
  selected_plan := public.effective_plan(NEW.tenant_id);
  IF selected_plan.staff_cap IS NULL THEN RETURN NEW; END IF;

  SELECT count(DISTINCT user_id) INTO used
  FROM public.user_roles
  WHERE tenant_id = NEW.tenant_id
    AND role IN ('tenant_admin','receptionist','shopkeeper')
    AND user_id <> NEW.user_id;

  IF used >= selected_plan.staff_cap THEN
    RAISE EXCEPTION 'staff_cap_reached' USING DETAIL = 'limit=' || selected_plan.staff_cap;
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS trg_enforce_staff_cap ON public.user_roles;
CREATE TRIGGER trg_enforce_staff_cap
  BEFORE INSERT OR UPDATE OF tenant_id, role, user_id ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_staff_cap();

CREATE OR REPLACE FUNCTION public.enforce_customer_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  selected_plan public.plans;
  used integer;
BEGIN
  IF NEW.status <> 'active' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE'
     AND OLD.tenant_id = NEW.tenant_id
     AND OLD.status = 'active' THEN
    RETURN NEW;
  END IF;

  PERFORM 1 FROM public.tenants WHERE id = NEW.tenant_id FOR UPDATE;
  selected_plan := public.effective_plan(NEW.tenant_id);
  IF selected_plan.customer_cap IS NULL THEN RETURN NEW; END IF;

  SELECT count(*) INTO used
  FROM public.customers
  WHERE tenant_id = NEW.tenant_id
    AND status = 'active'
    AND id <> NEW.id;

  IF used >= selected_plan.customer_cap THEN
    RAISE EXCEPTION 'customer_cap_reached' USING DETAIL = 'limit=' || selected_plan.customer_cap;
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS trg_enforce_customer_cap ON public.customers;
CREATE TRIGGER trg_enforce_customer_cap
  BEFORE INSERT OR UPDATE OF status, tenant_id ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.enforce_customer_cap();

CREATE OR REPLACE FUNCTION public.set_customer_archived(
  _customer_id uuid,
  _archived boolean,
  _reason text DEFAULT NULL::text
)
RETURNS public.customers
LANGUAGE plpgsql
SET search_path = public
AS $fn$
DECLARE customer_row public.customers;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF _archived IS NULL THEN RAISE EXCEPTION 'archive_state_required'; END IF;
  IF char_length(coalesce(_reason, '')) > 500 THEN RAISE EXCEPTION 'archive_reason_too_long'; END IF;

  SELECT * INTO customer_row FROM public.customers WHERE id = _customer_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
  IF NOT (
    public.is_super_admin()
    OR (customer_row.tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  ) THEN RAISE EXCEPTION 'permission_denied'; END IF;

  IF _archived AND customer_row.archived_at IS NOT NULL THEN RETURN customer_row; END IF;
  IF NOT _archived AND customer_row.archived_at IS NULL THEN RETURN customer_row; END IF;

  IF _archived THEN
    IF EXISTS (
      SELECT 1 FROM public.visits v
      WHERE v.customer_id = customer_row.id AND v.tenant_id = customer_row.tenant_id AND v.exit_time IS NULL
    ) THEN RAISE EXCEPTION 'customer_has_open_visit'; END IF;
    IF EXISTS (
      SELECT 1 FROM public.locker_rentals lr
      WHERE lr.customer_id = customer_row.id AND lr.tenant_id = customer_row.tenant_id AND lr.status = 'active'
    ) THEN RAISE EXCEPTION 'customer_has_active_locker'; END IF;
  END IF;

  PERFORM set_config('app.customer_archive', 'on', true);
  UPDATE public.customers
  SET archived_at = CASE WHEN _archived THEN now() ELSE NULL END,
      archived_by = CASE WHEN _archived THEN auth.uid() ELSE NULL END,
      archive_reason = CASE WHEN _archived THEN nullif(trim(coalesce(_reason, '')), '') ELSE NULL END,
      status = CASE WHEN _archived THEN 'inactive'::public.customer_status ELSE 'active'::public.customer_status END
  WHERE id = customer_row.id
  RETURNING * INTO customer_row;

  RETURN customer_row;
END $fn$;

DROP TRIGGER IF EXISTS trg_feature_lock_session_slots ON public.session_slots;
CREATE TRIGGER trg_feature_lock_session_slots
  BEFORE INSERT ON public.session_slots
  FOR EACH ROW EXECUTE FUNCTION public.enforce_feature_trigger('sessions');

DROP TRIGGER IF EXISTS trg_feature_lock_locker_rentals ON public.locker_rentals;
CREATE TRIGGER trg_feature_lock_locker_rentals
  BEFORE INSERT ON public.locker_rentals
  FOR EACH ROW EXECUTE FUNCTION public.enforce_feature_trigger('lockers');

DROP TRIGGER IF EXISTS trg_feature_lock_pool_keys ON public.pool_keys;
CREATE TRIGGER trg_feature_lock_pool_keys
  BEFORE INSERT ON public.pool_keys
  FOR EACH ROW EXECUTE FUNCTION public.enforce_feature_trigger('keys_management');

DROP TRIGGER IF EXISTS trg_feature_lock_expenses ON public.expenses;
CREATE TRIGGER trg_feature_lock_expenses
  BEFORE INSERT ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.enforce_feature_trigger('accounting');

ALTER TABLE public.wallet_ledger DROP CONSTRAINT IF EXISTS wallet_ledger_kind_check;
ALTER TABLE public.wallet_ledger
  ADD CONSTRAINT wallet_ledger_kind_check
  CHECK (kind IN ('topup','monthly_fee','refund','adjustment','coupon_credit','plan_purchase'));

CREATE OR REPLACE FUNCTION public.tenant_billing_overview()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  tid uuid := public.current_tenant_id();
  tenant_row public.tenants;
  selected_plan public.plans;
  current_plan public.plans;
  wallet_balance integer := 0;
  wallet_currency text := 'AFN';
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF tid IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;

  SELECT * INTO tenant_row FROM public.tenants WHERE id = tid;
  IF NOT FOUND THEN RAISE EXCEPTION 'tenant_not_found'; END IF;
  selected_plan := public.effective_plan(tid);
  IF tenant_row.plan_id IS NOT NULL THEN
    SELECT * INTO current_plan FROM public.plans WHERE id = tenant_row.plan_id;
  END IF;
  SELECT balance, currency INTO wallet_balance, wallet_currency
  FROM public.tenant_wallets WHERE tenant_id = tid;

  RETURN jsonb_build_object(
    'tenant_id', tid,
    'plan_id', tenant_row.plan_id,
    'plan_code', coalesce(current_plan.code, 'free'),
    'plan_name', coalesce(current_plan.name, 'Free'),
    'paid_until', tenant_row.paid_until,
    'expired', tenant_row.paid_until IS NOT NULL AND tenant_row.paid_until <= now(),
    'effective_plan_id', selected_plan.id,
    'effective_plan_code', selected_plan.code,
    'effective_plan_name', selected_plan.name,
    'customer_cap', selected_plan.customer_cap,
    'staff_cap', selected_plan.staff_cap,
    'customers_used', (SELECT count(*)::int FROM public.customers WHERE tenant_id = tid AND status = 'active'),
    'staff_used', (SELECT count(DISTINCT user_id)::int FROM public.user_roles WHERE tenant_id = tid AND role IN ('tenant_admin','receptionist','shopkeeper')),
    'features', coalesce(selected_plan.features, '{}'::jsonb),
    'wallet_balance', coalesce(wallet_balance, 0),
    'currency', coalesce(wallet_currency, 'AFN')
  );
END $fn$;

REVOKE ALL ON FUNCTION public.tenant_billing_overview() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.tenant_billing_overview() TO authenticated;

CREATE OR REPLACE FUNCTION public.protect_tenant_plan_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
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

DROP TRIGGER IF EXISTS trg_protect_tenant_plan_fields ON public.tenants;
CREATE TRIGGER trg_protect_tenant_plan_fields
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.protect_tenant_plan_fields();

CREATE OR REPLACE FUNCTION public.purchase_plan(_plan_id uuid, _period text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  tid uuid := public.current_tenant_id();
  tenant_row public.tenants;
  selected_plan public.plans;
  amount integer;
  balance integer := 0;
  new_balance integer;
  starts_from timestamptz;
  new_paid_until timestamptz;
  ledger_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF tid IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT public.has_tenant_role('tenant_admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF _period NOT IN ('monthly','annual') THEN RAISE EXCEPTION 'invalid_billing_period'; END IF;

  SELECT * INTO tenant_row FROM public.tenants WHERE id = tid FOR UPDATE;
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
    VALUES (tid, 0)
    ON CONFLICT (tenant_id) DO NOTHING;

    SELECT w.balance INTO balance FROM public.tenant_wallets w WHERE w.tenant_id = tid FOR UPDATE;
    IF balance < amount THEN RAISE EXCEPTION 'insufficient_wallet_balance'; END IF;

    ledger_id := public._wallet_write(
      tid,
      'plan_purchase',
      -amount,
      selected_plan.id,
      'Plan ' || selected_plan.code || ' (' || _period || ')',
      NULL
    );
  ELSE
    SELECT w.balance INTO balance FROM public.tenant_wallets w WHERE w.tenant_id = tid;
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
  WHERE id = tid;

  IF new_balance IS NULL THEN
    SELECT w.balance INTO new_balance FROM public.tenant_wallets w WHERE w.tenant_id = tid;
  END IF;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (
    tid,
    auth.uid(),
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

REVOKE ALL ON FUNCTION public.purchase_plan(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.purchase_plan(uuid,text) TO authenticated;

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
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT * INTO selected_plan FROM public.plans WHERE id = _plan_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'plan_not_found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tenants WHERE id = _tenant_id) THEN
    RAISE EXCEPTION 'tenant_not_found';
  END IF;

  UPDATE public.tenants
  SET plan_id = selected_plan.id,
      customer_cap = selected_plan.customer_cap,
      staff_cap = selected_plan.staff_cap,
      monthly_fee = selected_plan.monthly_fee,
      paid_until = CASE WHEN selected_plan.monthly_fee = 0 THEN NULL ELSE _paid_until END
  WHERE id = _tenant_id;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (_tenant_id, auth.uid(), 'plan_assigned', 'billing', jsonb_build_object(
    'plan_id', selected_plan.id, 'plan_code', selected_plan.code, 'paid_until', _paid_until
  ));

  RETURN jsonb_build_object('ok', true, 'plan_id', selected_plan.id, 'paid_until', _paid_until);
END $fn$;

REVOKE ALL ON FUNCTION public.admin_set_tenant_plan(uuid,uuid,timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_tenant_plan(uuid,uuid,timestamptz) TO authenticated;
