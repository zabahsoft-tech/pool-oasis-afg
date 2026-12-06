CREATE OR REPLACE FUNCTION public.archive_package(_package_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p public.packages%rowtype;
  assigned_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT * INTO p FROM public.packages WHERE id = _package_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'package_not_found'; END IF;
  IF NOT public.can_manage_accounting(p.tenant_id) THEN RAISE EXCEPTION 'permission_denied'; END IF;

  IF p.active THEN
    UPDATE public.packages SET active = false WHERE id = p.id;
  END IF;
  SELECT count(*) INTO assigned_count FROM public.memberships WHERE package_id = p.id;
  RETURN jsonb_build_object('id', p.id, 'archived', true, 'memberships', assigned_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_sale_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.sales%rowtype;
  p public.packages%rowtype;
  prod public.products%rowtype;
  new_membership_id uuid;
BEGIN
  SELECT * INTO s FROM public.sales WHERE id = new.sale_id;
  IF NOT FOUND OR s.status <> 'completed' OR s.tenant_id <> new.tenant_id THEN
    RAISE EXCEPTION 'invalid_sale';
  END IF;
  IF new.qty IS NULL OR new.qty <= 0 OR new.unit_price IS NULL OR new.unit_price < 0
     OR new.line_total IS DISTINCT FROM (new.qty * new.unit_price) THEN
    RAISE EXCEPTION 'invalid_sale_item';
  END IF;

  IF new.kind = 'product' THEN
    IF new.product_id IS NULL THEN RAISE EXCEPTION 'product_required'; END IF;
    SELECT * INTO prod FROM public.products
      WHERE id = new.product_id AND tenant_id = new.tenant_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;
    IF prod.stock_qty IS NOT NULL AND prod.stock_qty < new.qty THEN
      RAISE EXCEPTION 'insufficient_stock';
    END IF;
    UPDATE public.products
       SET stock_qty = CASE WHEN stock_qty IS NULL THEN NULL ELSE stock_qty - new.qty END
     WHERE id = prod.id;
  ELSIF new.kind = 'membership' THEN
    IF new.qty <> 1 THEN RAISE EXCEPTION 'membership_quantity_must_be_one'; END IF;
    IF new.package_id IS NULL THEN RAISE EXCEPTION 'package_required'; END IF;
    IF s.customer_id IS NULL THEN RAISE EXCEPTION 'membership_requires_customer'; END IF;
    SELECT * INTO p FROM public.packages
      WHERE id = new.package_id AND tenant_id = new.tenant_id AND active = true;
    IF NOT FOUND THEN RAISE EXCEPTION 'package_not_available'; END IF;
    INSERT INTO public.memberships(
      tenant_id, customer_id, package_id, starts_at,
      expires_at, entries_total, entries_used,
      price_paid, discount_percent_snapshot, status, sold_by
    ) VALUES (
      new.tenant_id, s.customer_id, p.id, now(),
      CASE WHEN p.duration_days IS NOT NULL THEN now() + (p.duration_days || ' days')::interval ELSE NULL END,
      p.entries_included, 0,
      new.line_total, p.discount_percent, 'active', s.operator_id
    ) RETURNING id INTO new_membership_id;
    new.membership_id := new_membership_id;
  END IF;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_sale_void()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  it public.sale_items%rowtype;
  bal numeric;
BEGIN
  IF old.status = 'voided' OR new.status <> 'voided' THEN RETURN new; END IF;
  FOR it IN SELECT * FROM public.sale_items WHERE sale_id = new.id LOOP
    IF it.kind = 'product' AND it.product_id IS NOT NULL THEN
      UPDATE public.products
         SET stock_qty = CASE WHEN stock_qty IS NULL THEN NULL ELSE stock_qty + it.qty END
       WHERE id = it.product_id AND tenant_id = it.tenant_id
       RETURNING stock_qty INTO bal;
      INSERT INTO public.stock_movements(
        tenant_id, product_id, kind, qty, balance_after, sale_id, reason, created_by
      ) VALUES (
        it.tenant_id, it.product_id, 'void', it.qty, bal, new.id, 'Sale voided', auth.uid()
      );
    ELSIF it.kind = 'membership' AND it.membership_id IS NOT NULL THEN
      UPDATE public.memberships SET status = 'cancelled'
       WHERE id = it.membership_id AND entries_used = 0;
      IF NOT FOUND THEN RAISE EXCEPTION 'membership_already_used'; END IF;
    END IF;
  END LOOP;
  RETURN new;
END;
$$;

-- Stock movement rows are now written after restocking by handle_sale_void.
CREATE OR REPLACE FUNCTION public.log_void_stock_movement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_sale_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF old.status = 'voided' THEN RAISE EXCEPTION 'sale_already_voided'; END IF;
  IF new.status <> 'voided' OR current_setting('app.pos_sale_correction', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'use_correct_pos_sale';
  END IF;
  IF new.id IS DISTINCT FROM old.id
     OR new.tenant_id IS DISTINCT FROM old.tenant_id
     OR new.customer_id IS DISTINCT FROM old.customer_id
     OR new.cashbox_session_id IS DISTINCT FROM old.cashbox_session_id
     OR new.operator_id IS DISTINCT FROM old.operator_id
     OR new.subtotal IS DISTINCT FROM old.subtotal
     OR new.discount IS DISTINCT FROM old.discount
     OR new.total IS DISTINCT FROM old.total
     OR new.payment_method IS DISTINCT FROM old.payment_method
     OR new.notes IS DISTINCT FROM old.notes
     OR new.created_at IS DISTINCT FROM old.created_at THEN
    RAISE EXCEPTION 'completed_sale_immutable';
  END IF;
  RETURN new;
END;
$$;

CREATE TRIGGER sales_protect_update
BEFORE UPDATE ON public.sales
FOR EACH ROW EXECUTE FUNCTION public.protect_sale_update();

CREATE OR REPLACE FUNCTION public.correct_pos_sale(
  _sale_id uuid,
  _reason text,
  _items jsonb DEFAULT NULL,
  _payment_method public.payment_method DEFAULT NULL,
  _discount integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  original public.sales%rowtype;
  replacement public.sales%rowtype;
  item jsonb;
  item_kind text;
  item_qty integer;
  item_price integer;
  new_subtotal integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF length(trim(coalesce(_reason, ''))) < 3 THEN RAISE EXCEPTION 'correction_reason_required'; END IF;

  SELECT * INTO original FROM public.sales WHERE id = _sale_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'sale_not_found'; END IF;
  IF NOT public.can_manage_accounting(original.tenant_id) THEN RAISE EXCEPTION 'permission_denied'; END IF;
  IF original.status = 'voided' AND _items IS NULL THEN
    RETURN jsonb_build_object('originalSaleId', original.id, 'replacementSaleId', NULL, 'alreadyVoided', true);
  END IF;
  IF original.status <> 'completed' THEN RAISE EXCEPTION 'sale_already_voided'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.cashbox_sessions cs
    WHERE cs.id = original.cashbox_session_id AND cs.tenant_id = original.tenant_id AND cs.status = 'open'
  ) THEN RAISE EXCEPTION 'closed_shift_correction'; END IF;
  IF EXISTS (SELECT 1 FROM public.visit_charges vc WHERE vc.settled_sale_id = original.id)
     OR EXISTS (SELECT 1 FROM public.locker_rentals lr WHERE lr.settled_sale_id = original.id) THEN
    RAISE EXCEPTION 'sale_has_settled_dependencies';
  END IF;
  IF EXISTS (SELECT 1 FROM public.sale_items si WHERE si.sale_id = original.id AND si.kind NOT IN ('product', 'membership')) THEN
    RAISE EXCEPTION 'unsupported_sale_correction';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.sale_items si
    JOIN public.memberships m ON m.id = si.membership_id
    WHERE si.sale_id = original.id AND m.entries_used > 0
  ) THEN RAISE EXCEPTION 'membership_already_used'; END IF;

  PERFORM set_config('app.pos_sale_correction', 'on', true);
  UPDATE public.sales SET status = 'voided' WHERE id = original.id;

  IF _items IS NULL THEN
    INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
    VALUES (original.tenant_id, auth.uid(), 'sale_voided', 'pos',
      jsonb_build_object('sale_id', original.id, 'reason', trim(_reason)));
    RETURN jsonb_build_object('originalSaleId', original.id, 'replacementSaleId', NULL, 'alreadyVoided', false);
  END IF;

  IF jsonb_typeof(_items) IS DISTINCT FROM 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'replacement_empty';
  END IF;
  IF _payment_method IS NULL THEN RAISE EXCEPTION 'payment_method_required'; END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    item_kind := item->>'kind';
    IF item_kind NOT IN ('product', 'membership') THEN RAISE EXCEPTION 'unsupported_sale_correction'; END IF;
    IF coalesce(item->>'qty', '') !~ '^[0-9]+$' OR coalesce(item->>'unit_price', '') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'invalid_sale_item';
    END IF;
    item_qty := (item->>'qty')::integer;
    item_price := (item->>'unit_price')::integer;
    IF item_qty <= 0 OR (item_kind = 'membership' AND item_qty <> 1) THEN RAISE EXCEPTION 'invalid_sale_item'; END IF;
    IF item_kind = 'product' AND coalesce(item->>'product_id', '') = '' THEN RAISE EXCEPTION 'product_required'; END IF;
    IF item_kind = 'membership' AND coalesce(item->>'package_id', '') = '' THEN RAISE EXCEPTION 'package_required'; END IF;
    new_subtotal := new_subtotal + item_qty * item_price;
  END LOOP;
  IF _discount IS NULL OR _discount < 0 OR _discount > new_subtotal THEN RAISE EXCEPTION 'invalid_discount'; END IF;

  INSERT INTO public.sales(
    tenant_id, customer_id, cashbox_session_id, operator_id,
    subtotal, discount, total, payment_method, notes
  ) VALUES (
    original.tenant_id, original.customer_id, original.cashbox_session_id, auth.uid(),
    new_subtotal, _discount, new_subtotal - _discount, _payment_method,
    format('Correction of %s: %s', original.id, trim(_reason))
  ) RETURNING * INTO replacement;

  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    item_kind := item->>'kind';
    item_qty := (item->>'qty')::integer;
    item_price := (item->>'unit_price')::integer;
    INSERT INTO public.sale_items(
      sale_id, tenant_id, kind, product_id, package_id, qty, unit_price, line_total
    ) VALUES (
      replacement.id, replacement.tenant_id, item_kind::public.sale_item_kind,
      CASE WHEN item_kind = 'product' THEN (item->>'product_id')::uuid ELSE NULL END,
      CASE WHEN item_kind = 'membership' THEN (item->>'package_id')::uuid ELSE NULL END,
      item_qty, item_price, item_qty * item_price
    );
  END LOOP;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (original.tenant_id, auth.uid(), 'sale_replaced', 'pos',
    jsonb_build_object(
      'sale_id', original.id,
      'replacement_sale_id', replacement.id,
      'reason', trim(_reason),
      'items', _items,
      'discount', _discount,
      'payment_method', _payment_method
    ));
  RETURN jsonb_build_object('originalSaleId', original.id, 'replacementSaleId', replacement.id, 'alreadyVoided', false);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.archive_package(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.archive_package(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.correct_pos_sale(uuid, text, jsonb, public.payment_method, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.correct_pos_sale(uuid, text, jsonb, public.payment_method, integer) TO authenticated, service_role;