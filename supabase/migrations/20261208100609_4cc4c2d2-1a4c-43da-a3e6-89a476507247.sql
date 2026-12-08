CREATE OR REPLACE FUNCTION public.visit_account(_visit_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  t uuid := public.current_tenant_id();
  result jsonb;
BEGIN
  IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
  IF coalesce(cardinality(_visit_ids), 0) = 0
     OR cardinality(_visit_ids) > 100
     OR (SELECT count(*) FROM public.visits WHERE tenant_id = t AND id = ANY(_visit_ids)) <> cardinality(_visit_ids) THEN
    RAISE EXCEPTION 'visit_not_found';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'id', v.id,
    'customer', c.full_name,
    'member_code', c.member_code,
    'key', k.key_code,
    'locker', l.code,
    'entry_time', v.entry_time,
    'exit_time', v.exit_time,
    'membership', v.membership_id IS NOT NULL,
    'membership_details', CASE WHEN v.membership_id IS NULL THEN NULL ELSE (
      SELECT jsonb_build_object(
        'id', m.id,
        'package_name', p.name,
        'package_type', p.type,
        'starts_at', m.starts_at,
        'expires_at', m.expires_at,
        'entries_total', m.entries_total,
        'entries_used', m.entries_used,
        'entries_remaining', CASE WHEN m.entries_total IS NULL THEN NULL ELSE greatest(m.entries_total - m.entries_used, 0) END,
        'status', m.status,
        'price_paid', m.price_paid,
        'discount_percent', m.discount_percent_snapshot
      )
        FROM public.memberships m
        LEFT JOIN public.packages p ON p.id = m.package_id AND p.tenant_id = t
       WHERE m.id = v.membership_id AND m.tenant_id = t
    ) END,
    'entry_due', CASE WHEN v.payment_due THEN coalesce((public.compute_entry_fee(c.id)->>'final')::integer, 0) ELSE 0 END,
    'payment_due', v.payment_due,
    'charges', coalesce((
      SELECT jsonb_agg(to_jsonb(ch) ORDER BY ch.created_at)
        FROM public.visit_charges ch
       WHERE ch.visit_id = v.id AND ch.tenant_id = t
    ), '[]'::jsonb),
    'sales', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id,
        'subtotal', s.subtotal,
        'discount', s.discount,
        'total', s.total,
        'payment_method', s.payment_method,
        'created_at', s.created_at,
        'items', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'name', coalesce(p.name, pkg.name, si.kind::text),
            'qty', si.qty,
            'unit_price', si.unit_price,
            'line_total', si.line_total,
            'kind', si.kind
          ))
            FROM public.sale_items si
            LEFT JOIN public.products p ON p.id = si.product_id
            LEFT JOIN public.packages pkg ON pkg.id = si.package_id
           WHERE si.sale_id = s.id AND si.tenant_id = t
        ), '[]'::jsonb)
      ))
        FROM public.sales s
       WHERE s.tenant_id = t AND s.status = 'completed' AND (
         s.id IN (SELECT settled_sale_id FROM public.visit_charges WHERE visit_id = v.id AND tenant_id = t)
         OR s.id IN (
           SELECT (details->>'sale_id')::uuid FROM public.audit_logs
            WHERE tenant_id = t AND module = 'visits' AND details->>'visit_id' = v.id::text
              AND action IN ('visit_entrance_payment', 'visit_checkout_completed')
              AND details->>'sale_id' IS NOT NULL
         )
         OR (s.customer_id = v.customer_id AND s.created_at BETWEEN v.entry_time - interval '5 minutes' AND coalesce(v.exit_time, now()) + interval '5 minutes')
       )
    ), '[]'::jsonb)
  )) INTO result
    FROM public.visits v
    JOIN public.customers c ON c.id = v.customer_id
    JOIN public.pool_keys k ON k.id = v.key_id
    LEFT JOIN public.lockers l ON l.id = v.locker_id
   WHERE v.tenant_id = t AND v.id = ANY(_visit_ids);

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.visit_account(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.visit_account(uuid[]) TO authenticated, service_role;