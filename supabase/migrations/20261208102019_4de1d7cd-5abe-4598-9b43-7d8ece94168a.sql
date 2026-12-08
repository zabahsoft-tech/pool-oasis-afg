CREATE OR REPLACE FUNCTION public.checkin_visit_group(
  _customers uuid[],
  _key_id uuid,
  _locker_id uuid,
  _use_membership boolean,
  _pay_now boolean,
  _share_existing boolean,
  _payment_method public.payment_method,
  _discount integer
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  t uuid := public.current_tenant_id();
  c uuid;
  k public.pool_keys;
  m public.memberships;
  fee integer;
  v uuid;
  s uuid;
  visits jsonb := '[]'::jsonb;
  receipts jsonb := '[]'::jsonb;
  fees bigint[] := '{}';
  total_fee bigint := 0;
  cumulative bigint := 0;
  target bigint;
  allocated bigint := 0;
  current_discount integer;
  idx integer := 0;
BEGIN
  IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  IF coalesce(cardinality(_customers), 0) = 0
     OR cardinality(_customers) > 100
     OR EXISTS (SELECT 1 FROM unnest(_customers) x GROUP BY x HAVING count(*) > 1)
     OR array_position(_customers, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_group';
  END IF;
  IF _discount IS NULL OR _discount < 0 THEN RAISE EXCEPTION 'invalid_discount'; END IF;
  IF NOT _pay_now AND _discount <> 0 THEN RAISE EXCEPTION 'invalid_discount'; END IF;

  SELECT * INTO k FROM public.pool_keys WHERE id = _key_id AND tenant_id = t FOR UPDATE;
  IF NOT FOUND
     OR (_share_existing AND (k.status <> 'assigned' OR NOT EXISTS (
       SELECT 1 FROM public.visits WHERE key_id = k.id AND tenant_id = t AND exit_time IS NULL
     )))
     OR (NOT _share_existing AND k.status <> 'available') THEN
    RAISE EXCEPTION 'key_unavailable';
  END IF;
  IF _locker_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.lockers WHERE id = _locker_id AND tenant_id = t AND status = 'available')
     AND NOT (_share_existing AND EXISTS (
       SELECT 1 FROM public.visits WHERE key_id = k.id AND tenant_id = t AND locker_id = _locker_id AND exit_time IS NULL
     )) THEN
    RAISE EXCEPTION 'locker_unavailable';
  END IF;

  PERFORM id FROM public.customers WHERE id = ANY(_customers) AND tenant_id = t ORDER BY id FOR UPDATE;

  FOREACH c IN ARRAY _customers LOOP
    IF NOT EXISTS (SELECT 1 FROM public.customers WHERE id = c AND tenant_id = t AND status = 'active') THEN
      RAISE EXCEPTION 'customer_not_found';
    END IF;
    IF EXISTS (SELECT 1 FROM public.visits WHERE customer_id = c AND tenant_id = t AND exit_time IS NULL) THEN
      RAISE EXCEPTION 'customer_already_inside';
    END IF;
    m := NULL;
    IF _use_membership THEN m := public.active_membership_for(c); END IF;
    fee := CASE WHEN m.id IS NOT NULL THEN 0 ELSE coalesce((public.compute_entry_fee(c)->>'final')::integer, 0) END;
    fees := array_append(fees, fee);
    total_fee := total_fee + fee;
  END LOOP;

  IF _discount > total_fee THEN RAISE EXCEPTION 'invalid_discount'; END IF;
  IF _pay_now AND total_fee > 0 AND _payment_method IS NULL THEN RAISE EXCEPTION 'payment_method_required'; END IF;

  FOREACH c IN ARRAY _customers LOOP
    idx := idx + 1;
    m := NULL;
    IF _use_membership THEN m := public.active_membership_for(c); END IF;
    fee := fees[idx]::integer;
    INSERT INTO public.visits(tenant_id, customer_id, key_id, locker_id, operator_id, membership_id, payment_due)
    VALUES (t, c, k.id, _locker_id, auth.uid(), m.id, fee > 0)
    RETURNING id INTO v;
    visits := visits || jsonb_build_array(v);

    IF fee > 0 AND _pay_now THEN
      cumulative := cumulative + fee;
      target := floor((_discount::numeric * cumulative) / total_fee)::bigint;
      current_discount := (target - allocated)::integer;
      allocated := target;
      s := public.create_pos_sale(
        c,
        _payment_method,
        current_discount,
        jsonb_build_array(jsonb_build_object('kind', 'entry', 'qty', 1, 'unit_price', fee)),
        '{}',
        v
      );
      receipts := receipts || jsonb_build_array(s);
      INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
      VALUES (t, auth.uid(), 'visit_entrance_payment', 'visits', jsonb_build_object(
        'visit_id', v,
        'sale_id', s,
        'payment_method', _payment_method,
        'discount', current_discount,
        'entry_fee', fee,
        'amount_paid', fee - current_discount
      ));
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'visit_ids', visits,
    'sale_ids', receipts,
    'discount', _discount,
    'payment_method', _payment_method
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.checkin_individual_keys(
  _assignments jsonb,
  _use_membership boolean,
  _pay_now boolean,
  _payment_method public.payment_method,
  _discount integer
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  t uuid := public.current_tenant_id();
  a jsonb;
  r jsonb;
  m public.memberships;
  visits jsonb := '[]'::jsonb;
  sales jsonb := '[]'::jsonb;
  fees bigint[] := '{}';
  customers uuid[] := '{}';
  fee bigint;
  total_fee bigint := 0;
  cumulative bigint := 0;
  target bigint;
  allocated bigint := 0;
  current_discount integer;
  idx integer := 0;
BEGIN
  IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  IF jsonb_typeof(_assignments) IS DISTINCT FROM 'array'
     OR jsonb_array_length(_assignments) = 0
     OR jsonb_array_length(_assignments) > 100 THEN
    RAISE EXCEPTION 'invalid_group';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(_assignments) x GROUP BY x->>'key_id' HAVING count(*) > 1)
     OR EXISTS (SELECT 1 FROM jsonb_array_elements(_assignments) x GROUP BY x->>'customer_id' HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'invalid_group';
  END IF;
  IF _discount IS NULL OR _discount < 0 THEN RAISE EXCEPTION 'invalid_discount'; END IF;
  IF NOT _pay_now AND _discount <> 0 THEN RAISE EXCEPTION 'invalid_discount'; END IF;

  PERFORM id FROM public.pool_keys
   WHERE tenant_id = t AND id IN (SELECT (x->>'key_id')::uuid FROM jsonb_array_elements(_assignments) x)
   ORDER BY id FOR UPDATE;

  FOR a IN SELECT value FROM jsonb_array_elements(_assignments) LOOP
    m := NULL;
    IF _use_membership THEN m := public.active_membership_for((a->>'customer_id')::uuid); END IF;
    fee := CASE WHEN m.id IS NOT NULL THEN 0 ELSE coalesce((public.compute_entry_fee((a->>'customer_id')::uuid)->>'final')::integer, 0) END;
    fees := array_append(fees, fee);
    customers := array_append(customers, (a->>'customer_id')::uuid);
    total_fee := total_fee + fee;
  END LOOP;

  IF _discount > total_fee THEN RAISE EXCEPTION 'invalid_discount'; END IF;
  IF _pay_now AND total_fee > 0 AND _payment_method IS NULL THEN RAISE EXCEPTION 'payment_method_required'; END IF;

  FOR a IN SELECT value FROM jsonb_array_elements(_assignments) LOOP
    idx := idx + 1;
    cumulative := cumulative + fees[idx];
    IF total_fee > 0 THEN
      target := floor((_discount::numeric * cumulative) / total_fee)::bigint;
    ELSE
      target := 0;
    END IF;
    current_discount := (target - allocated)::integer;
    allocated := target;
    r := public.checkin_visit_group(
      ARRAY[(a->>'customer_id')::uuid],
      (a->>'key_id')::uuid,
      NULL,
      _use_membership,
      _pay_now,
      false,
      _payment_method,
      current_discount
    );
    visits := visits || (r->'visit_ids');
    sales := sales || (r->'sale_ids');
  END LOOP;

  RETURN jsonb_build_object(
    'visit_ids', visits,
    'sale_ids', sales,
    'discount', _discount,
    'payment_method', _payment_method
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.checkin_visit_group(
  _customers uuid[],
  _key_id uuid,
  _locker_id uuid DEFAULT NULL,
  _use_membership boolean DEFAULT true,
  _pay_now boolean DEFAULT true,
  _share_existing boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
SET search_path TO 'public'
AS $function$
  SELECT public.checkin_visit_group(_customers, _key_id, _locker_id, _use_membership, _pay_now, _share_existing, 'cash'::public.payment_method, 0);
$function$;

CREATE OR REPLACE FUNCTION public.checkin_individual_keys(
  _assignments jsonb,
  _use_membership boolean DEFAULT true,
  _pay_now boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE sql
SET search_path TO 'public'
AS $function$
  SELECT public.checkin_individual_keys(_assignments, _use_membership, _pay_now, 'cash'::public.payment_method, 0);
$function$;

REVOKE ALL ON FUNCTION public.checkin_visit_group(uuid[], uuid, uuid, boolean, boolean, boolean, public.payment_method, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.checkin_visit_group(uuid[], uuid, uuid, boolean, boolean, boolean, public.payment_method, integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.checkin_individual_keys(jsonb, boolean, boolean, public.payment_method, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.checkin_individual_keys(jsonb, boolean, boolean, public.payment_method, integer) TO authenticated, service_role;