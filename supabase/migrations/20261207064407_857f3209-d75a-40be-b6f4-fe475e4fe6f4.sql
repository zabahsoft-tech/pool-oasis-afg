CREATE OR REPLACE FUNCTION public.add_pos_visit_charges(_visit_id uuid, _items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  checkout_tenant_id uuid := public.current_tenant_id();
  visit_row public.visits%rowtype;
  item jsonb;
  item_kind text;
  item_qty integer;
  ref_id uuid;
  line_name text;
  line_price integer;
  product_stock integer;
  requested_qty integer;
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
      SELECT p.name, p.price, p.stock_qty INTO line_name, line_price, product_stock
       FROM public.products p
       WHERE p.id = ref_id AND p.tenant_id = checkout_tenant_id AND p.active = true
       FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'product_not_available'; END IF;
      IF product_stock IS NOT NULL THEN
        SELECT coalesce(sum(vc.qty), 0)::integer INTO requested_qty
         FROM public.visit_charges vc
         WHERE vc.visit_id = visit_row.id AND vc.product_id = ref_id AND vc.settled_sale_id IS NULL;
        requested_qty := requested_qty + item_qty;
        IF requested_qty > product_stock THEN RAISE EXCEPTION 'insufficient_stock'; END IF;
      END IF;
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
$function$;