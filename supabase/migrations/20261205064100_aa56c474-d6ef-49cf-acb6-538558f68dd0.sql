CREATE OR REPLACE FUNCTION public.admin_set_staff_active(_user_id uuid, _active boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE t uuid := public.current_tenant_id();
BEGIN
  IF t IS NULL OR NOT public.has_tenant_role('tenant_admin') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF _user_id = auth.uid() AND NOT _active THEN
    RAISE EXCEPTION 'cannot_deactivate_self';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
     WHERE user_id = _user_id AND tenant_id = t
       AND role IN ('tenant_admin','receptionist','shopkeeper')
  ) THEN
    RAISE EXCEPTION 'staff_not_in_tenant';
  END IF;
  IF NOT _active
     AND EXISTS (
       SELECT 1 FROM public.user_roles
       WHERE user_id = _user_id AND tenant_id = t AND role = 'tenant_admin'
     )
     AND NOT EXISTS (
       SELECT 1
       FROM public.user_roles ur
       JOIN public.profiles p ON p.id = ur.user_id
       WHERE ur.tenant_id = t
         AND ur.role = 'tenant_admin'
         AND ur.user_id <> _user_id
         AND p.active
     ) THEN
    RAISE EXCEPTION 'last_active_tenant_admin';
  END IF;
  UPDATE public.profiles SET active = _active WHERE id = _user_id;
END $$;

CREATE OR REPLACE FUNCTION public.admin_remove_staff(_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE t uuid := public.current_tenant_id();
BEGIN
  IF t IS NULL OR NOT public.has_tenant_role('tenant_admin') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF _user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot_remove_self';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
     WHERE user_id = _user_id AND tenant_id = t
       AND role IN ('tenant_admin','receptionist','shopkeeper')
  ) THEN
    RAISE EXCEPTION 'staff_not_in_tenant';
  END IF;
  IF EXISTS (
       SELECT 1 FROM public.user_roles
       WHERE user_id = _user_id AND tenant_id = t AND role = 'tenant_admin'
     )
     AND NOT EXISTS (
       SELECT 1
       FROM public.user_roles ur
       JOIN public.profiles p ON p.id = ur.user_id
       WHERE ur.tenant_id = t
         AND ur.role = 'tenant_admin'
         AND ur.user_id <> _user_id
         AND p.active
     ) THEN
    RAISE EXCEPTION 'last_active_tenant_admin';
  END IF;
  DELETE FROM public.user_roles
   WHERE user_id = _user_id
     AND tenant_id = t
     AND role IN ('tenant_admin','receptionist','shopkeeper');
END $$;

REVOKE ALL ON FUNCTION public.admin_set_staff_active(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_remove_staff(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_staff_active(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_staff(uuid) TO authenticated;