
-- 1. key_assignments: require staff role
DROP POLICY IF EXISTS "key_assign_insert" ON public.key_assignments;
DROP POLICY IF EXISTS "key_assign_update" ON public.key_assignments;

CREATE POLICY "key_assign_insert" ON public.key_assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = current_tenant_id()
    AND (has_tenant_role('tenant_admin'::app_role) OR has_tenant_role('receptionist'::app_role))
  );

CREATE POLICY "key_assign_update" ON public.key_assignments
  FOR UPDATE TO authenticated
  USING (
    tenant_id = current_tenant_id()
    AND (has_tenant_role('tenant_admin'::app_role) OR has_tenant_role('receptionist'::app_role))
  )
  WITH CHECK (
    tenant_id = current_tenant_id()
    AND (has_tenant_role('tenant_admin'::app_role) OR has_tenant_role('receptionist'::app_role))
  );

-- 2. visits: require staff role on insert
DROP POLICY IF EXISTS "visits_insert" ON public.visits;
CREATE POLICY "visits_insert" ON public.visits
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = current_tenant_id()
    AND (has_tenant_role('tenant_admin'::app_role) OR has_tenant_role('receptionist'::app_role))
  );

-- Also tighten visits_update with role check
DROP POLICY IF EXISTS "visits_update" ON public.visits;
CREATE POLICY "visits_update" ON public.visits
  FOR UPDATE TO authenticated
  USING (
    tenant_id = current_tenant_id()
    AND (has_tenant_role('tenant_admin'::app_role) OR has_tenant_role('receptionist'::app_role))
  )
  WITH CHECK (
    tenant_id = current_tenant_id()
    AND (has_tenant_role('tenant_admin'::app_role) OR has_tenant_role('receptionist'::app_role))
  );

-- 3. tenants: limit anon SELECT to safe branding columns only
REVOKE SELECT ON public.tenants FROM anon;
GRANT SELECT (id, name, slug, logo_url, brand_color, city, status) ON public.tenants TO anon;

-- 4. Prevent changing created_by on tenants unless super admin
CREATE OR REPLACE FUNCTION public.prevent_tenant_owner_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.created_by IS DISTINCT FROM OLD.created_by AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'created_by cannot be modified';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_tenant_owner_change ON public.tenants;
CREATE TRIGGER trg_prevent_tenant_owner_change
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.prevent_tenant_owner_change();

-- 5. Tighten self initial admin: only allowed if NO admin exists yet for this tenant
DROP POLICY IF EXISTS "user_roles_self_initial_admin" ON public.user_roles;
CREATE POLICY "user_roles_self_initial_admin" ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND role = 'tenant_admin'::app_role
    AND EXISTS (
      SELECT 1 FROM public.tenants t
      WHERE t.id = user_roles.tenant_id
        AND t.created_by = auth.uid()
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.tenant_id = user_roles.tenant_id
        AND ur.role = 'tenant_admin'::app_role
    )
  );
