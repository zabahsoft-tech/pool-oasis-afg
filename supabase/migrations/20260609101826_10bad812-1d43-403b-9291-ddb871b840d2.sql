
-- 1) Restrict plan_coupons SELECT to super admin only
DROP POLICY IF EXISTS "Coupons readable by authenticated" ON public.plan_coupons;
CREATE POLICY "Coupons readable by super admin" ON public.plan_coupons
  FOR SELECT TO authenticated USING (is_super_admin());

-- 2) Tighten self-initial tenant_admin assignment to tenants the user created
DROP POLICY IF EXISTS user_roles_self_initial_admin ON public.user_roles;
CREATE POLICY user_roles_self_initial_admin ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND role = 'tenant_admin'::app_role
    AND EXISTS (
      SELECT 1 FROM public.tenants t
      WHERE t.id = user_roles.tenant_id AND t.created_by = auth.uid()
    )
  );

-- 3) Add explicit write policies on wallet_topups
CREATE POLICY wallet_topups_tenant_admin_insert ON public.wallet_topups
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = current_tenant_id()
    AND has_tenant_role('tenant_admin'::app_role)
  );

CREATE POLICY wallet_topups_super_admin_update ON public.wallet_topups
  FOR UPDATE TO authenticated
  USING (is_super_admin()) WITH CHECK (is_super_admin());

CREATE POLICY wallet_topups_super_admin_delete ON public.wallet_topups
  FOR DELETE TO authenticated
  USING (is_super_admin());
