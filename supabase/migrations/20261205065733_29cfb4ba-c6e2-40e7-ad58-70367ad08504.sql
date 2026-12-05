DROP POLICY IF EXISTS "sales: tenant read" ON public.sales;
CREATE POLICY "sales: tenant read" ON public.sales FOR SELECT TO authenticated
USING (
  public.is_super_admin()
  OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id))
);

DROP POLICY IF EXISTS "sales: staff insert" ON public.sales;
CREATE POLICY "sales: staff insert" ON public.sales FOR INSERT TO authenticated
WITH CHECK (
  tenant_id = public.current_tenant_id()
  AND operator_id = (select auth.uid())
  AND public.can_manage_accounting(tenant_id)
);

DROP POLICY IF EXISTS "sales: void by owner or admin" ON public.sales;
CREATE POLICY "sales: void by owner or admin" ON public.sales FOR UPDATE TO authenticated
USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "sale_items: tenant read" ON public.sale_items;
CREATE POLICY "sale_items: tenant read" ON public.sale_items FOR SELECT TO authenticated
USING (
  public.is_super_admin()
  OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id))
);

DROP POLICY IF EXISTS "sale_items: staff insert" ON public.sale_items;
CREATE POLICY "sale_items: staff insert" ON public.sale_items FOR INSERT TO authenticated
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "sale_items: admin update" ON public.sale_items;
CREATE POLICY "sale_items: admin update" ON public.sale_items FOR UPDATE TO authenticated
USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "cashbox: own or admin read" ON public.cashbox_sessions;
CREATE POLICY "cashbox: own or admin read" ON public.cashbox_sessions FOR SELECT TO authenticated
USING (
  public.is_super_admin()
  OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id))
);

DROP POLICY IF EXISTS "cashbox: staff insert own" ON public.cashbox_sessions;
CREATE POLICY "cashbox: staff insert own" ON public.cashbox_sessions FOR INSERT TO authenticated
WITH CHECK (
  tenant_id = public.current_tenant_id()
  AND operator_id = (select auth.uid())
  AND public.can_manage_accounting(tenant_id)
);

DROP POLICY IF EXISTS "cashbox: own or admin update" ON public.cashbox_sessions;
CREATE POLICY "cashbox: own or admin update" ON public.cashbox_sessions FOR UPDATE TO authenticated
USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

REVOKE ALL ON FUNCTION public.today_revenue() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.today_revenue() TO service_role;