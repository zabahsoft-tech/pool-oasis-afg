ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS accounting_access text NOT NULL DEFAULT 'none';

UPDATE public.user_roles
SET accounting_access = 'manage'
WHERE role IN ('tenant_admin', 'super_admin')
  AND accounting_access <> 'manage';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'user_roles_accounting_access_check'
      AND conrelid = 'public.user_roles'::regclass
  ) THEN
    ALTER TABLE public.user_roles
      ADD CONSTRAINT user_roles_accounting_access_check
      CHECK (accounting_access IN ('none', 'view', 'manage'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.can_view_accounting(_tenant_id uuid DEFAULT public.current_tenant_id())
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND ur.tenant_id = _tenant_id
      AND p.active
      AND (ur.role = 'tenant_admin' OR ur.accounting_access IN ('view', 'manage'))
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_accounting(_tenant_id uuid DEFAULT public.current_tenant_id())
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND ur.tenant_id = _tenant_id
      AND p.active
      AND (ur.role = 'tenant_admin' OR ur.accounting_access = 'manage')
  );
$$;

REVOKE ALL ON FUNCTION public.can_view_accounting(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_manage_accounting(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_accounting(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_accounting(uuid) TO authenticated, service_role;