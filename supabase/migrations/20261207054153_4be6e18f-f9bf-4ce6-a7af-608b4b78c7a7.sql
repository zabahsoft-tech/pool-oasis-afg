CREATE OR REPLACE FUNCTION public.validate_locker_rental()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _locker public.lockers%rowtype;
  _validate_payment boolean := tg_op = 'INSERT';
BEGIN
  IF new.tenant_id <> public.current_tenant_id()
     OR NOT (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('receptionist')) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF tg_op = 'UPDATE' AND (
    new.tenant_id <> old.tenant_id OR new.locker_id <> old.locker_id
    OR new.customer_id <> old.customer_id OR new.starts_on <> old.starts_on
  ) THEN
    RAISE EXCEPTION 'rental_identity_immutable';
  END IF;

  IF tg_op = 'INSERT' AND new.starts_on < current_date THEN
    RAISE EXCEPTION 'invalid_rental_dates';
  END IF;
  IF new.status = 'active' AND new.ends_on < current_date THEN
    RAISE EXCEPTION 'invalid_rental_dates';
  END IF;

  IF tg_op = 'UPDATE' THEN
    _validate_payment := old.payment_status IS DISTINCT FROM new.payment_status;
  END IF;

  IF new.payment_status = 'paid' THEN
    IF new.settled_sale_id IS NULL THEN
      RAISE EXCEPTION 'payment_sale_required';
    END IF;
    -- Validate authorization and the completed sale only when payment is first
    -- recorded. A later sale correction must not prevent a status-only closure.
    IF _validate_payment THEN
      IF NOT public.can_manage_accounting(new.tenant_id) THEN
        RAISE EXCEPTION 'payment_not_authorized';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM public.sales s
        WHERE s.id = new.settled_sale_id AND s.tenant_id = new.tenant_id
          AND s.customer_id = new.customer_id AND s.total = new.price
          AND s.status = 'completed'
      ) THEN
        RAISE EXCEPTION 'payment_sale_required';
      END IF;
    END IF;
  ELSIF new.settled_sale_id IS NOT NULL OR new.paid_at IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_payment_state';
  END IF;

  IF tg_op = 'UPDATE' AND old.payment_status = 'paid' AND (
    new.payment_status <> 'paid' OR new.settled_sale_id IS DISTINCT FROM old.settled_sale_id
    OR new.price <> old.price
  ) THEN
    RAISE EXCEPTION 'paid_rental_immutable';
  END IF;

  IF tg_op = 'UPDATE'
     AND (new.payment_status, new.settled_sale_id) IS DISTINCT FROM (old.payment_status, old.settled_sale_id)
     AND NOT public.can_manage_accounting(new.tenant_id) THEN
    RAISE EXCEPTION 'payment_not_authorized';
  END IF;

  SELECT * INTO _locker FROM public.lockers
  WHERE id = new.locker_id AND tenant_id = new.tenant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'locker_not_found'; END IF;
  IF new.status = 'active' AND _locker.status IN ('maintenance', 'out_of_order') THEN
    RAISE EXCEPTION 'locker_unavailable';
  END IF;

  -- Closure is operational, not a new customer assignment. Archived customers
  -- may therefore have their remaining active rental ended safely.
  IF new.status = 'active' AND NOT EXISTS (
    SELECT 1 FROM public.customers
    WHERE id = new.customer_id AND tenant_id = new.tenant_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'customer_not_found';
  END IF;

  RETURN new;
END;
$$;