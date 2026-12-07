CREATE OR REPLACE FUNCTION public.add_pos_visit_charges(_visit_id uuid, _items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  checkout_tenant_id uuid := public.current_tenant_id();
  visit_row public.visits%rowtype;
  item jsonb;
  item_kind text;
  item_qty integer;
  ref_id uuid;
  line_name text;
  line_price integer;
  charge_id uuid;
  charge_ids uuid[] := '{}';
  added_total integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF checkout_tenant_id IS NULL OR NOT public.can_manage_accounting(checkout_tenant_id) THEN RAISE EXCEPTION 'permission_denied'; END IF;
  IF jsonb_typeof(_items) IS DISTINCT FROM 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'empty_cart'; END IF;

  SELECT * INTO visit_row FROM public.visits
   WHERE id = _visit_id AND tenant_id = checkout_tenant_id AND exit_time IS NULL
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'visit_not_open'; END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    item_kind := item->>'kind';
    IF item_kind NOT IN ('product', 'package') THEN RAISE EXCEPTION 'unsupported_tab_item'; END IF;
    IF coalesce(item->>'qty', '') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'invalid_sale_item'; END IF;
    item_qty := (item->>'qty')::integer;
    IF item_qty <= 0 OR (item_kind = 'package' AND item_qty <> 1) THEN RAISE EXCEPTION 'invalid_sale_item'; END IF;
    ref_id := nullif(item->>'ref_id', '')::uuid;
    IF ref_id IS NULL THEN RAISE EXCEPTION 'invalid_sale_item'; END IF;

    IF item_kind = 'product' THEN
      SELECT p.name, p.price INTO line_name, line_price FROM public.products p
       WHERE p.id = ref_id AND p.tenant_id = checkout_tenant_id AND p.active = true;
      IF NOT FOUND THEN RAISE EXCEPTION 'product_not_available'; END IF;
    ELSE
      SELECT p.name, p.price INTO line_name, line_price FROM public.packages p
       WHERE p.id = ref_id AND p.tenant_id = checkout_tenant_id AND p.active = true;
      IF NOT FOUND THEN RAISE EXCEPTION 'package_not_available'; END IF;
    END IF;

    INSERT INTO public.visit_charges(
      tenant_id, visit_id, kind, product_id, package_id,
      name, qty, unit_price, line_total, operator_id
    ) VALUES (
      checkout_tenant_id, visit_row.id, item_kind,
      CASE WHEN item_kind = 'product' THEN ref_id ELSE NULL END,
      CASE WHEN item_kind = 'package' THEN ref_id ELSE NULL END,
      line_name, item_qty, line_price, item_qty * line_price, auth.uid()
    ) RETURNING id INTO charge_id;
    charge_ids := array_append(charge_ids, charge_id);
    added_total := added_total + item_qty * line_price;
  END LOOP;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (checkout_tenant_id, auth.uid(), 'pos_visit_charges_added', 'pos',
    jsonb_build_object('visit_id', visit_row.id, 'customer_id', visit_row.customer_id, 'charge_ids', charge_ids, 'amount', added_total));

  RETURN jsonb_build_object('visitId', visit_row.id, 'customerId', visit_row.customer_id, 'chargeIds', charge_ids, 'addedTotal', added_total);
END;
$$;

REVOKE ALL ON FUNCTION public.add_pos_visit_charges(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_pos_visit_charges(uuid, jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.checkout_visit(_visit_id uuid, _payment_method payment_method)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  checkout_tenant_id uuid := public.current_tenant_id();
  visit_row public.visits%rowtype;
  charge record;
  items jsonb := '[]'::jsonb;
  charge_ids uuid[] := '{}';
  fee jsonb;
  entry_amount integer := 0;
  new_sale_id uuid;
  changed_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF checkout_tenant_id IS NULL OR NOT public.can_manage_accounting(checkout_tenant_id) THEN RAISE EXCEPTION 'permission_denied'; END IF;
  IF _payment_method IS NULL THEN RAISE EXCEPTION 'payment_method_required'; END IF;

  SELECT * INTO visit_row FROM public.visits
   WHERE id = _visit_id AND tenant_id = checkout_tenant_id
   FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'visit_not_found'; END IF;
  IF visit_row.exit_time IS NOT NULL THEN RAISE EXCEPTION 'visit_already_closed'; END IF;

  FOR charge IN
    SELECT * FROM public.visit_charges
     WHERE visit_id = visit_row.id AND tenant_id = checkout_tenant_id AND settled_sale_id IS NULL
     ORDER BY created_at, id
     FOR UPDATE
  LOOP
    items := items || jsonb_build_array(jsonb_build_object(
      'kind', CASE WHEN charge.kind = 'package' THEN 'membership' ELSE 'product' END,
      'product_id', CASE WHEN charge.kind = 'product' THEN charge.product_id ELSE NULL END,
      'package_id', CASE WHEN charge.kind = 'package' THEN charge.package_id ELSE NULL END,
      'qty', charge.qty,
      'unit_price', charge.unit_price
    ));
    charge_ids := array_append(charge_ids, charge.id);
  END LOOP;

  IF visit_row.payment_due THEN
    fee := public.compute_entry_fee(visit_row.customer_id);
    entry_amount := coalesce(nullif(fee->>'final', '')::integer, 0);
    IF entry_amount > 0 THEN
      items := items || jsonb_build_array(jsonb_build_object('kind', 'entry', 'product_id', NULL, 'package_id', NULL, 'qty', 1, 'unit_price', entry_amount));
    END IF;
  END IF;

  IF jsonb_array_length(items) = 0 THEN RAISE EXCEPTION 'nothing_due'; END IF;

  new_sale_id := public.create_pos_sale(
    visit_row.customer_id,
    _payment_method,
    0,
    items,
    charge_ids,
    CASE WHEN entry_amount > 0 THEN visit_row.id ELSE NULL END
  );

  UPDATE public.visits SET exit_time = now(), payment_due = false
   WHERE id = visit_row.id AND tenant_id = checkout_tenant_id AND exit_time IS NULL;
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  IF changed_count <> 1 THEN RAISE EXCEPTION 'visit_payment_changed'; END IF;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (checkout_tenant_id, auth.uid(), 'visit_checkout_completed', 'visits',
    jsonb_build_object('visit_id', visit_row.id, 'customer_id', visit_row.customer_id, 'sale_id', new_sale_id, 'charge_ids', charge_ids, 'entry_amount', entry_amount));

  RETURN new_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.checkout_visit(uuid, payment_method) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkout_visit(uuid, payment_method) TO authenticated, service_role;