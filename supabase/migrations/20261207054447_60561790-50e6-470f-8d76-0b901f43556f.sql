CREATE OR REPLACE FUNCTION public.create_pos_sale(
  _customer_id uuid,
  _payment_method public.payment_method,
  _discount integer,
  _items jsonb,
  _tab_charge_ids uuid[] DEFAULT '{}',
  _entry_visit_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  checkout_tenant_id uuid := public.current_tenant_id();
  shift_row public.cashbox_sessions%rowtype;
  new_sale public.sales%rowtype;
  item jsonb;
  item_kind text;
  item_qty integer;
  item_price integer;
  new_subtotal integer := 0;
  changed_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF checkout_tenant_id IS NULL OR NOT public.can_manage_accounting(checkout_tenant_id) THEN RAISE EXCEPTION 'permission_denied'; END IF;
  IF _payment_method IS NULL THEN RAISE EXCEPTION 'payment_method_required'; END IF;
  IF _customer_id IS NULL AND _payment_method <> 'cash' THEN RAISE EXCEPTION 'walk_in_cash_only'; END IF;
  IF jsonb_typeof(_items) IS DISTINCT FROM 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'empty_cart'; END IF;
  IF _customer_id IS NULL AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(_items) WHERE value->>'kind' = 'membership'
  ) THEN RAISE EXCEPTION 'membership_customer_required'; END IF;
  IF _customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.customers c WHERE c.id = _customer_id AND c.tenant_id = checkout_tenant_id AND c.status = 'active'
  ) THEN RAISE EXCEPTION 'customer_not_found'; END IF;

  SELECT * INTO shift_row FROM public.cashbox_sessions
    WHERE operator_id = auth.uid() AND tenant_id = checkout_tenant_id AND status = 'open'
    ORDER BY opened_at DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no_open_shift'; END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    item_kind := item->>'kind';
    IF item_kind NOT IN ('product', 'membership', 'entry') THEN RAISE EXCEPTION 'unsupported_sale_item'; END IF;
    IF coalesce(item->>'qty', '') !~ '^[0-9]+$' OR coalesce(item->>'unit_price', '') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'invalid_sale_item';
    END IF;
    item_qty := (item->>'qty')::integer;
    item_price := (item->>'unit_price')::integer;
    IF item_qty <= 0 OR (item_kind IN ('membership', 'entry') AND item_qty <> 1) THEN RAISE EXCEPTION 'invalid_sale_item'; END IF;
    IF item_kind = 'product' AND coalesce(item->>'product_id', '') = '' THEN RAISE EXCEPTION 'product_required'; END IF;
    IF item_kind = 'membership' AND coalesce(item->>'package_id', '') = '' THEN RAISE EXCEPTION 'package_required'; END IF;
    new_subtotal := new_subtotal + item_qty * item_price;
  END LOOP;
  IF _discount IS NULL OR _discount < 0 OR _discount > new_subtotal THEN RAISE EXCEPTION 'invalid_discount'; END IF;

  INSERT INTO public.sales(
    tenant_id, customer_id, cashbox_session_id, operator_id,
    subtotal, discount, total, payment_method
  ) VALUES (
    checkout_tenant_id, _customer_id, shift_row.id, auth.uid(),
    new_subtotal, _discount, new_subtotal - _discount, _payment_method
  ) RETURNING * INTO new_sale;

  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    item_kind := item->>'kind';
    item_qty := (item->>'qty')::integer;
    item_price := (item->>'unit_price')::integer;
    INSERT INTO public.sale_items(
      sale_id, tenant_id, kind, product_id, package_id, qty, unit_price, line_total
    ) VALUES (
      new_sale.id, checkout_tenant_id, item_kind::public.sale_item_kind,
      CASE WHEN item_kind = 'product' THEN (item->>'product_id')::uuid ELSE NULL END,
      CASE WHEN item_kind = 'membership' THEN (item->>'package_id')::uuid ELSE NULL END,
      item_qty, item_price, item_qty * item_price
    );
  END LOOP;

  IF coalesce(cardinality(_tab_charge_ids), 0) > 0 THEN
    UPDATE public.visit_charges SET settled_sale_id = new_sale.id
     WHERE tenant_id = checkout_tenant_id AND settled_sale_id IS NULL AND id = ANY(_tab_charge_ids);
    GET DIAGNOSTICS changed_count = ROW_COUNT;
    IF changed_count <> cardinality(_tab_charge_ids) THEN RAISE EXCEPTION 'visit_charges_changed'; END IF;
  END IF;

  IF _entry_visit_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(_items) WHERE value->>'kind' = 'entry') THEN
      RAISE EXCEPTION 'entry_item_required';
    END IF;
    UPDATE public.visits SET payment_due = false
     WHERE id = _entry_visit_id AND tenant_id = checkout_tenant_id AND payment_due = true;
    GET DIAGNOSTICS changed_count = ROW_COUNT;
    IF changed_count <> 1 THEN RAISE EXCEPTION 'visit_payment_changed'; END IF;
  END IF;

  RETURN new_sale.id;
END;
$$;