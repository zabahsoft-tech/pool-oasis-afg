CREATE OR REPLACE FUNCTION public.customer_deletion_preview(_customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  customer_row public.customers;
  result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT * INTO customer_row FROM public.customers WHERE id = _customer_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
  IF NOT (
    public.is_super_admin()
    OR (customer_row.tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  ) THEN RAISE EXCEPTION 'permission_denied'; END IF;

  WITH counts AS (
    SELECT
      (SELECT count(*) FROM public.sales s WHERE s.customer_id = customer_row.id AND s.status = 'completed') AS completed_sales,
      (SELECT count(*) FROM public.sales s WHERE s.customer_id = customer_row.id AND s.status = 'voided') AS voided_sales,
      (SELECT count(*) FROM public.memberships m WHERE m.customer_id = customer_row.id
        AND m.status = 'active' AND (m.expires_at IS NULL OR m.expires_at > now())
        AND (m.entries_total IS NULL OR m.entries_used < m.entries_total)) AS usable_memberships,
      (SELECT count(*) FROM public.memberships m WHERE m.customer_id = customer_row.id) AS total_memberships,
      (SELECT count(*) FROM public.visits v WHERE v.customer_id = customer_row.id AND v.exit_time IS NULL) AS open_visits,
      (SELECT count(*) FROM public.visits v WHERE v.customer_id = customer_row.id) AS total_visits,
      (SELECT count(*) FROM public.locker_rentals lr WHERE lr.customer_id = customer_row.id AND lr.status = 'active') AS active_lockers,
      (SELECT count(*) FROM public.locker_rentals lr WHERE lr.customer_id = customer_row.id) AS total_locker_rentals,
      (SELECT count(*) FROM public.reservations r WHERE r.customer_id = customer_row.id) AS reservations,
      (SELECT count(*) FROM public.key_assignments ka WHERE ka.customer_id = customer_row.id) AS key_assignments
  )
  SELECT jsonb_build_object(
    'customerId', customer_row.id,
    'memberCode', customer_row.member_code,
    'completedSales', completed_sales,
    'voidedSales', voided_sales,
    'usableMemberships', usable_memberships,
    'totalMemberships', total_memberships,
    'openVisits', open_visits,
    'totalVisits', total_visits,
    'activeLockers', active_lockers,
    'totalLockerRentals', total_locker_rentals,
    'reservations', reservations,
    'keyAssignments', key_assignments,
    'canDelete', completed_sales = 0 AND usable_memberships = 0 AND open_visits = 0 AND active_lockers = 0
  ) INTO result FROM counts;
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_deletion_preview(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.customer_deletion_preview(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.protect_sale_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'voided' THEN
    IF current_setting('app.customer_delete', true) = 'on'
       AND OLD.customer_id IS NOT NULL AND NEW.customer_id IS NULL
       AND NEW.id = OLD.id AND NEW.tenant_id = OLD.tenant_id
       AND NEW.cashbox_session_id IS NOT DISTINCT FROM OLD.cashbox_session_id
       AND NEW.operator_id IS NOT DISTINCT FROM OLD.operator_id
       AND NEW.subtotal = OLD.subtotal AND NEW.discount = OLD.discount AND NEW.total = OLD.total
       AND NEW.payment_method = OLD.payment_method AND NEW.status = OLD.status
       AND NEW.notes IS NOT DISTINCT FROM OLD.notes AND NEW.created_at = OLD.created_at THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'sale_already_voided';
  END IF;
  IF NEW.status <> 'voided' OR current_setting('app.pos_sale_correction', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'use_correct_pos_sale';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.cashbox_session_id IS DISTINCT FROM OLD.cashbox_session_id
     OR NEW.operator_id IS DISTINCT FROM OLD.operator_id
     OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.discount IS DISTINCT FROM OLD.discount
     OR NEW.total IS DISTINCT FROM OLD.total
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'completed_sale_immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP POLICY "customers_delete" ON public.customers;
CREATE POLICY "customers_delete" ON public.customers
FOR DELETE TO authenticated
USING (
  current_setting('app.customer_delete', true) = 'on'
  AND (
    public.is_super_admin()
    OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  )
);

CREATE POLICY "locker_rentals_customer_delete" ON public.locker_rentals
FOR DELETE TO authenticated
USING (
  current_setting('app.customer_delete', true) = 'on'
  AND (
    public.is_super_admin()
    OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  )
);

CREATE OR REPLACE FUNCTION public.delete_customer_permanently(
  _customer_id uuid,
  _member_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  customer_row public.customers;
  preview jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT * INTO customer_row FROM public.customers WHERE id = _customer_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
  IF NOT (
    public.is_super_admin()
    OR (customer_row.tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  ) THEN RAISE EXCEPTION 'permission_denied'; END IF;
  IF _member_code IS DISTINCT FROM customer_row.member_code THEN RAISE EXCEPTION 'member_code_confirmation'; END IF;

  preview := public.customer_deletion_preview(_customer_id);
  IF (preview->>'completedSales')::integer > 0 THEN RAISE EXCEPTION 'customer_has_completed_payments'; END IF;
  IF (preview->>'usableMemberships')::integer > 0 THEN RAISE EXCEPTION 'customer_has_active_packages'; END IF;
  IF (preview->>'openVisits')::integer > 0 THEN RAISE EXCEPTION 'customer_has_open_visit'; END IF;
  IF (preview->>'activeLockers')::integer > 0 THEN RAISE EXCEPTION 'customer_has_active_locker'; END IF;

  PERFORM set_config('app.customer_delete', 'on', true);
  DELETE FROM public.locker_rentals WHERE customer_id = customer_row.id;
  DELETE FROM public.customers WHERE id = customer_row.id;
  IF NOT FOUND THEN RAISE EXCEPTION 'customer_delete_failed'; END IF;

  RETURN jsonb_build_object(
    'deletedCustomerId', _customer_id,
    'detachedVoidedSales', preview->'voidedSales'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_customer_permanently(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_customer_permanently(uuid, text) TO authenticated, service_role;