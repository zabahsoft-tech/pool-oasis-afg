CREATE OR REPLACE FUNCTION public.guard_staff_auth_deletion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT tenant_id FROM public.user_roles WHERE user_id=OLD.id AND tenant_id IS NOT NULL
    UNION SELECT tenant_id FROM public.profiles WHERE id=OLD.id AND tenant_id IS NOT NULL
    UNION SELECT tenant_id FROM public.cashbox_sessions WHERE operator_id=OLD.id AND status='open'
    ORDER BY tenant_id
  LOOP
    PERFORM 1 FROM public.tenants WHERE id=r.tenant_id FOR UPDATE;
    IF NOT public.super_admin_maintenance_allowed(r.tenant_id) THEN
      IF EXISTS(SELECT 1 FROM public.cashbox_sessions WHERE operator_id=OLD.id AND tenant_id=r.tenant_id AND status='open') THEN
        RAISE EXCEPTION 'staff_has_open_shift';
      END IF;
      IF EXISTS(SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=OLD.id AND ur.tenant_id=r.tenant_id AND ur.role='tenant_admin' AND p.active)
        AND NOT EXISTS(SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id<>OLD.id AND ur.tenant_id=r.tenant_id AND ur.role='tenant_admin' AND p.active) THEN
        RAISE EXCEPTION 'last_active_tenant_admin';
      END IF;
    END IF;
  END LOOP;
  RETURN OLD;
END $function$;
REVOKE ALL ON FUNCTION public.guard_staff_auth_deletion() FROM PUBLIC, anon, authenticated;