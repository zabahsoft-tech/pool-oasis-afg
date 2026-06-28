
-- 1) customers: restrict self-update columns via trigger
CREATE OR REPLACE FUNCTION public.restrict_customer_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_staff boolean;
BEGIN
  is_staff := public.is_super_admin()
    OR (NEW.tenant_id = public.current_tenant_id()
        AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('receptionist')));
  IF is_staff THEN
    RETURN NEW;
  END IF;
  -- Self-update path: only the row owner can hit this; lock down staff-managed fields.
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.member_code IS DISTINCT FROM OLD.member_code
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
     OR NEW.medical_notes IS DISTINCT FROM OLD.medical_notes
     OR NEW.national_id IS DISTINCT FROM OLD.national_id
     OR NEW.entry_category IS DISTINCT FROM OLD.entry_category
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
  THEN
    RAISE EXCEPTION 'not_authorized_to_update_staff_managed_fields';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_restrict_customer_self_update ON public.customers;
CREATE TRIGGER trg_restrict_customer_self_update
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_self_update();

-- 2) support_messages UPDATE: scope to authenticated
DROP POLICY IF EXISTS "update own thread messages" ON public.support_messages;
CREATE POLICY "update own thread messages"
ON public.support_messages
FOR UPDATE
TO authenticated
USING (
  public.is_super_admin()
  OR ((tenant_id = public.current_tenant_id()) AND public.has_tenant_role('tenant_admin'))
  OR (sender_user_id = auth.uid())
)
WITH CHECK (
  public.is_super_admin()
  OR ((tenant_id = public.current_tenant_id()) AND public.has_tenant_role('tenant_admin'))
  OR (sender_user_id = auth.uid())
);

-- 3) tenants anon exposure: drop anon SELECT policy; expose only safe columns via RPC
DROP POLICY IF EXISTS tenants_select_public_branding ON public.tenants;
REVOKE SELECT ON public.tenants FROM anon;

CREATE OR REPLACE FUNCTION public.get_public_tenant(_slug text)
RETURNS TABLE (
  id uuid,
  name text,
  slug text,
  logo_url text,
  brand_color text,
  city text,
  status tenant_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.id, t.name, t.slug, t.logo_url, t.brand_color, t.city, t.status
    FROM public.tenants t
   WHERE t.slug = _slug AND t.status = 'active'
   LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_public_tenant(text) TO anon, authenticated;

-- 4) user_roles insert: prevent escalation to super_admin and require tenant scoping
DROP POLICY IF EXISTS user_roles_admin_insert ON public.user_roles;
CREATE POLICY user_roles_admin_insert
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_super_admin()
  OR (
    tenant_id IS NOT NULL
    AND tenant_id = public.current_tenant_id()
    AND public.has_tenant_role('tenant_admin')
    AND role IN ('tenant_admin'::app_role, 'receptionist'::app_role, 'shopkeeper'::app_role, 'customer'::app_role)
  )
);

DROP POLICY IF EXISTS user_roles_admin_update ON public.user_roles;
CREATE POLICY user_roles_admin_update
ON public.user_roles
FOR UPDATE
TO authenticated
USING (
  public.is_super_admin()
  OR ((tenant_id = public.current_tenant_id()) AND public.has_tenant_role('tenant_admin'))
)
WITH CHECK (
  public.is_super_admin()
  OR (
    tenant_id IS NOT NULL
    AND tenant_id = public.current_tenant_id()
    AND public.has_tenant_role('tenant_admin')
    AND role IN ('tenant_admin'::app_role, 'receptionist'::app_role, 'shopkeeper'::app_role, 'customer'::app_role)
  )
);

-- 5) realtime.messages: require authenticated subscribers
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authenticated_only_realtime_read" ON realtime.messages;
CREATE POLICY "authenticated_only_realtime_read"
ON realtime.messages
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);
