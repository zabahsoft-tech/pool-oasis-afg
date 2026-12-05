CREATE OR REPLACE FUNCTION public.can_view_accounting(_tenant_id uuid DEFAULT public.current_tenant_id())
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=(select auth.uid()) AND active)
 AND (public.is_super_admin() OR EXISTS(
 SELECT 1 FROM public.user_roles ur WHERE ur.user_id=(select auth.uid()) AND ur.tenant_id=_tenant_id
 AND ur.role IN ('tenant_admin','receptionist','shopkeeper')
 AND (ur.role='tenant_admin' OR ur.accounting_access IN ('view','manage'))));
$$;
CREATE OR REPLACE FUNCTION public.can_manage_accounting(_tenant_id uuid DEFAULT public.current_tenant_id())
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=(select auth.uid()) AND active)
 AND (public.is_super_admin() OR EXISTS(
 SELECT 1 FROM public.user_roles ur WHERE ur.user_id=(select auth.uid()) AND ur.tenant_id=_tenant_id
 AND ur.role IN ('tenant_admin','receptionist','shopkeeper')
 AND (ur.role='tenant_admin' OR ur.accounting_access='manage')));
$$;
REVOKE ALL ON FUNCTION public.can_view_accounting(uuid), public.can_manage_accounting(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_accounting(uuid), public.can_manage_accounting(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "financial notification visibility" ON public.system_notifications;
CREATE POLICY "financial notification visibility" ON public.system_notifications AS RESTRICTIVE FOR SELECT TO authenticated
USING (kind::text NOT IN ('sale_completed','cashbox_closed','shift_variance','daily_summary') OR public.can_view_accounting(tenant_id));

ALTER POLICY audit_select ON public.audit_logs USING (public.is_super_admin() OR (tenant_id=public.current_tenant_id() AND public.has_tenant_role('tenant_admin')));

CREATE OR REPLACE FUNCTION public.protect_visit_payment_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.can_manage_accounting(OLD.tenant_id) THEN
  IF NEW.payment_due IS DISTINCT FROM OLD.payment_due OR NEW.membership_id IS DISTINCT FROM OLD.membership_id THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF OLD.exit_time IS NULL AND NEW.exit_time IS NOT NULL AND (OLD.payment_due OR EXISTS(SELECT 1 FROM public.visit_charges WHERE visit_id=OLD.id AND settled_sale_id IS NULL)) THEN RAISE EXCEPTION 'not_authorized'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_visit_payment_changes() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS protect_visit_payment_changes ON public.visits;
CREATE TRIGGER protect_visit_payment_changes BEFORE UPDATE ON public.visits FOR EACH ROW EXECUTE FUNCTION public.protect_visit_payment_changes();