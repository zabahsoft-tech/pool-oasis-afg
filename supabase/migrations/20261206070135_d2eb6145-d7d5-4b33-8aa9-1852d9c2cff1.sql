CREATE OR REPLACE FUNCTION public.cancel_standalone_membership(_membership_id uuid, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE m public.memberships%rowtype; cid uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
 IF length(trim(coalesce(_reason,''))) < 3 THEN RAISE EXCEPTION 'correction_reason_required'; END IF;
 SELECT customer_id INTO cid FROM public.memberships WHERE id=_membership_id;
 IF cid IS NULL THEN RAISE EXCEPTION 'membership_not_found'; END IF;
 PERFORM 1 FROM public.customers WHERE id=cid FOR UPDATE;
 SELECT * INTO m FROM public.memberships WHERE id=_membership_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'membership_not_found'; END IF;
 IF NOT public.can_manage_accounting(m.tenant_id) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF EXISTS(SELECT 1 FROM public.sale_items WHERE membership_id=m.id) THEN RAISE EXCEPTION 'membership_has_payment'; END IF;
 IF m.entries_used > 0 OR EXISTS(SELECT 1 FROM public.visits WHERE membership_id=m.id) THEN RAISE EXCEPTION 'membership_already_used'; END IF;
 IF m.status='cancelled' THEN RETURN jsonb_build_object('membershipId',m.id,'alreadyCancelled',true); END IF;
 UPDATE public.memberships SET status='cancelled' WHERE id=m.id;
 INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(m.tenant_id,auth.uid(),'standalone_membership_cancelled','memberships',jsonb_build_object('membership_id',m.id,'customer_id',m.customer_id,'price_paid',m.price_paid,'reason',trim(_reason)));
 RETURN jsonb_build_object('membershipId',m.id,'alreadyCancelled',false);
END; $$;
REVOKE ALL ON FUNCTION public.cancel_standalone_membership(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.cancel_standalone_membership(uuid,text) TO authenticated,service_role;
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.correct_pos_sale(uuid,text,jsonb,public.payment_method,integer)'::regprocedure) INTO definition;
 IF position('IF NOT EXISTS (' IN definition)=0 THEN RAISE EXCEPTION 'unexpected_correct_pos_sale_definition'; END IF;
 definition := replace(definition, 'IF NOT EXISTS (', 'IF original.cashbox_session_id IS NOT NULL AND NOT EXISTS (');
 EXECUTE definition;
END $$;
CREATE OR REPLACE FUNCTION public.customer_deletion_preview(_customer_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.customers%rowtype; result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND active) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 SELECT * INTO c FROM public.customers WHERE id=_customer_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
 IF NOT (public.is_super_admin() OR (c.tenant_id=public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 WITH counts AS (SELECT
 (SELECT count(*) FROM public.sales WHERE customer_id=c.id AND status='completed') completed_sales,
 (SELECT count(*) FROM public.sales WHERE customer_id=c.id AND status='voided') voided_sales,
 (SELECT count(*) FROM public.memberships WHERE customer_id=c.id AND status='active' AND (expires_at IS NULL OR expires_at>now()) AND (entries_total IS NULL OR entries_used<entries_total)) usable_memberships,
 (SELECT count(*) FROM public.memberships WHERE customer_id=c.id) total_memberships,
 (SELECT count(*) FROM public.visits WHERE customer_id=c.id AND exit_time IS NULL) open_visits,
 (SELECT count(*) FROM public.visits WHERE customer_id=c.id) total_visits,
 (SELECT count(*) FROM public.locker_rentals WHERE customer_id=c.id AND status='active') active_lockers,
 (SELECT count(*) FROM public.locker_rentals WHERE customer_id=c.id) total_locker_rentals,
 (SELECT count(*) FROM public.reservations WHERE customer_id=c.id) reservations,
 (SELECT count(*) FROM public.key_assignments WHERE customer_id=c.id) key_assignments)
 SELECT jsonb_build_object('customerId',c.id,'memberCode',c.member_code,'completedSales',completed_sales,'voidedSales',voided_sales,'usableMemberships',usable_memberships,'totalMemberships',total_memberships,'openVisits',open_visits,'totalVisits',total_visits,'activeLockers',active_lockers,'totalLockerRentals',total_locker_rentals,'reservations',reservations,'keyAssignments',key_assignments,'canDelete',completed_sales=0 AND usable_memberships=0 AND open_visits=0 AND active_lockers=0) INTO result FROM counts;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.customer_deletion_preview(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.customer_deletion_preview(uuid) TO authenticated,service_role;