
-- 1) audit_logs INSERT: restrict to tenant_admin or super_admin
DROP POLICY IF EXISTS audit_insert ON public.audit_logs;
CREATE POLICY audit_insert ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    is_super_admin()
    OR (tenant_id = current_tenant_id() AND has_tenant_role('tenant_admin'::app_role))
  );

-- 2) customers INSERT: restrict to staff roles
DROP POLICY IF EXISTS customers_insert ON public.customers;
CREATE POLICY customers_insert ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = current_tenant_id()
    AND (
      has_tenant_role('tenant_admin'::app_role)
      OR has_tenant_role('receptionist'::app_role)
    )
  );

-- 3) customers UPDATE: restrict to staff roles, with a self-update fallback
DROP POLICY IF EXISTS customers_update ON public.customers;
CREATE POLICY customers_update ON public.customers
  FOR UPDATE TO authenticated
  USING (
    (tenant_id = current_tenant_id() AND (
      has_tenant_role('tenant_admin'::app_role)
      OR has_tenant_role('receptionist'::app_role)
    ))
    OR user_id = auth.uid()
    OR auth_user_id = auth.uid()
  )
  WITH CHECK (
    (tenant_id = current_tenant_id() AND (
      has_tenant_role('tenant_admin'::app_role)
      OR has_tenant_role('receptionist'::app_role)
    ))
    OR user_id = auth.uid()
    OR auth_user_id = auth.uid()
  );

-- 4) visit_charges UPDATE: restrict to staff roles
DROP POLICY IF EXISTS "tenant staff update visit_charges" ON public.visit_charges;
CREATE POLICY "tenant staff update visit_charges" ON public.visit_charges
  FOR UPDATE TO authenticated
  USING (
    tenant_id = current_tenant_id()
    AND (
      has_tenant_role('tenant_admin'::app_role)
      OR has_tenant_role('receptionist'::app_role)
    )
  )
  WITH CHECK (
    tenant_id = current_tenant_id()
    AND (
      has_tenant_role('tenant_admin'::app_role)
      OR has_tenant_role('receptionist'::app_role)
    )
  );

-- 5) tenants public branding: scope public policy to anon and limit anon columns
DROP POLICY IF EXISTS tenants_select_public_branding ON public.tenants;
CREATE POLICY tenants_select_public_branding ON public.tenants
  FOR SELECT TO anon
  USING (status = 'active');

-- Limit anon to safe branding columns only
REVOKE SELECT ON public.tenants FROM anon;
GRANT SELECT (id, name, slug, logo_url, brand_color, city, status) ON public.tenants TO anon;
