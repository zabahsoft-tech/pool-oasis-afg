ALTER TABLE public.customers
  ADD COLUMN archived_at timestamp with time zone,
  ADD COLUMN archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN archive_reason text;

CREATE INDEX customers_tenant_archived_idx ON public.customers (tenant_id, archived_at);

CREATE OR REPLACE FUNCTION public.protect_customer_archive_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.archived_at IS DISTINCT FROM OLD.archived_at
      OR NEW.archived_by IS DISTINCT FROM OLD.archived_by
      OR NEW.archive_reason IS DISTINCT FROM OLD.archive_reason)
     AND current_setting('app.customer_archive', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'use_set_customer_archived';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_customer_archive
BEFORE UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.protect_customer_archive_fields();

CREATE OR REPLACE FUNCTION public.set_customer_archived(
  _customer_id uuid,
  _archived boolean,
  _reason text DEFAULT NULL
)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  customer_row public.customers;
  tenant_cap integer;
  active_customers integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF _archived IS NULL THEN RAISE EXCEPTION 'archive_state_required'; END IF;
  IF char_length(coalesce(_reason, '')) > 500 THEN RAISE EXCEPTION 'archive_reason_too_long'; END IF;

  SELECT * INTO customer_row FROM public.customers WHERE id = _customer_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
  IF NOT (
    public.is_super_admin()
    OR (
      customer_row.tenant_id = public.current_tenant_id()
      AND public.has_tenant_role('tenant_admin')
    )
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
  ELSE
    SELECT t.customer_cap INTO tenant_cap FROM public.tenants t WHERE t.id = customer_row.tenant_id FOR UPDATE;
    IF tenant_cap IS NOT NULL THEN
      SELECT count(*) INTO active_customers FROM public.customers c
      WHERE c.tenant_id = customer_row.tenant_id AND c.status = 'active';
      IF active_customers >= tenant_cap THEN RAISE EXCEPTION 'customer_cap_reached'; END IF;
    END IF;
  END IF;

  PERFORM set_config('app.customer_archive', 'on', true);
  UPDATE public.customers
  SET archived_at = CASE WHEN _archived THEN now() ELSE NULL END,
      archived_by = CASE WHEN _archived THEN auth.uid() ELSE NULL END,
      archive_reason = CASE WHEN _archived THEN nullif(trim(coalesce(_reason, '')), '') ELSE NULL END,
      status = CASE WHEN _archived THEN 'inactive'::public.customer_status ELSE 'active'::public.customer_status END
  WHERE id = customer_row.id
  RETURNING * INTO customer_row;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (
    customer_row.tenant_id,
    auth.uid(),
    CASE WHEN _archived THEN 'customer_archived' ELSE 'customer_restored' END,
    'customers',
    jsonb_build_object('customer_id', customer_row.id, 'reason', nullif(trim(coalesce(_reason, '')), ''))
  );
  RETURN customer_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_customer_archived(uuid, boolean, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_customer_archived(uuid, boolean, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_customer_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cap integer;
  used integer;
BEGIN
  SELECT customer_cap INTO cap FROM public.tenants WHERE id = NEW.tenant_id FOR UPDATE;
  IF cap IS NULL THEN RETURN NEW; END IF;
  SELECT count(*) INTO used FROM public.customers
  WHERE tenant_id = NEW.tenant_id AND status = 'active';
  IF used >= cap THEN RAISE EXCEPTION 'customer_cap_reached'; END IF;
  RETURN NEW;
END;
$$;