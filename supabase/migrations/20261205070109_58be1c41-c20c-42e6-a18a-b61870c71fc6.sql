CREATE OR REPLACE FUNCTION public.protect_staff_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE tid uuid; was_owner boolean; losing_owner boolean; target uuid;
BEGIN
  IF TG_OP='DELETE' THEN tid:=OLD.tenant_id; target:=OLD.user_id;
  ELSE tid:=NEW.tenant_id; target:=NEW.user_id;
  END IF;
  IF tid IS NOT NULL THEN PERFORM 1 FROM public.tenants WHERE id=tid FOR UPDATE; END IF;
  IF TG_OP <> 'DELETE' AND NEW.role IN ('tenant_admin','super_admin') THEN NEW.accounting_access:='manage'; END IF;
  IF TG_OP='UPDATE' AND OLD.user_id=(select auth.uid()) AND NOT public.is_super_admin() THEN
    IF NEW.accounting_access IS DISTINCT FROM OLD.accounting_access OR NEW.role IS DISTINCT FROM OLD.role OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'cannot_change_own_role';
    END IF;
  END IF;
  IF TG_OP='DELETE' AND OLD.user_id=(select auth.uid()) THEN RAISE EXCEPTION 'cannot_remove_self'; END IF;
  IF TG_OP IN ('UPDATE','DELETE') THEN
    was_owner:=OLD.role='tenant_admin' AND EXISTS(SELECT 1 FROM public.profiles WHERE id=OLD.user_id AND active);
    IF TG_OP='DELETE' THEN losing_owner:=true;
    ELSE losing_owner:=NEW.role<>'tenant_admin' OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id OR NEW.user_id IS DISTINCT FROM OLD.user_id;
    END IF;
    IF was_owner AND losing_owner AND NOT EXISTS(
      SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
      WHERE ur.tenant_id=OLD.tenant_id AND ur.role='tenant_admin' AND ur.user_id<>OLD.user_id AND p.active
    ) THEN RAISE EXCEPTION 'last_active_tenant_admin'; END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_staff_assignment() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS protect_staff_assignment ON public.user_roles;
CREATE TRIGGER protect_staff_assignment BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.protect_staff_assignment();

CREATE OR REPLACE FUNCTION public.protect_staff_profile_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record;
BEGIN
  IF NEW.active IS DISTINCT FROM OLD.active THEN
    IF OLD.id=(select auth.uid()) THEN RAISE EXCEPTION 'cannot_change_own_status'; END IF;
    FOR r IN SELECT tenant_id FROM public.user_roles WHERE user_id=OLD.id AND role='tenant_admin' AND tenant_id IS NOT NULL ORDER BY tenant_id LOOP
      PERFORM 1 FROM public.tenants WHERE id=r.tenant_id FOR UPDATE;
      IF NOT NEW.active AND NOT EXISTS(
        SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
        WHERE ur.tenant_id=r.tenant_id AND ur.role='tenant_admin' AND ur.user_id<>OLD.id AND p.active
      ) THEN RAISE EXCEPTION 'last_active_tenant_admin'; END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_staff_profile_status() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS protect_staff_profile_status ON public.profiles;
CREATE TRIGGER protect_staff_profile_status BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_staff_profile_status();

CREATE OR REPLACE FUNCTION public.set_staff_role_atomic(_tenant_id uuid, _user_id uuid, _role public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE role_id uuid;
BEGIN
  IF _role NOT IN ('tenant_admin','receptionist','shopkeeper') THEN RAISE EXCEPTION 'invalid_staff_role'; END IF;
  PERFORM 1 FROM public.tenants WHERE id=_tenant_id FOR UPDATE;
  SELECT id INTO role_id FROM public.user_roles WHERE tenant_id=_tenant_id AND user_id=_user_id AND role IN ('tenant_admin','receptionist','shopkeeper') ORDER BY created_at LIMIT 1 FOR UPDATE;
  IF role_id IS NULL THEN RAISE EXCEPTION 'staff_not_in_tenant'; END IF;
  UPDATE public.user_roles SET role=_role, accounting_access=CASE WHEN _role='tenant_admin' THEN 'manage' ELSE accounting_access END WHERE id=role_id;
  DELETE FROM public.user_roles WHERE tenant_id=_tenant_id AND user_id=_user_id AND id<>role_id AND role IN ('tenant_admin','receptionist','shopkeeper');
END $$;
REVOKE ALL ON FUNCTION public.set_staff_role_atomic(uuid,uuid,public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_staff_role_atomic(uuid,uuid,public.app_role) TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_staff_cap()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cap integer; used integer;
BEGIN
  IF NEW.tenant_id IS NULL OR NEW.role NOT IN ('tenant_admin','receptionist','shopkeeper') THEN RETURN NEW; END IF;
  SELECT staff_cap INTO cap FROM public.tenants WHERE id=NEW.tenant_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=NEW.user_id AND tenant_id=NEW.tenant_id AND role IN ('tenant_admin','receptionist','shopkeeper')) THEN RETURN NEW; END IF;
  IF cap IS NULL THEN RETURN NEW; END IF;
  SELECT count(distinct user_id) INTO used FROM public.user_roles WHERE tenant_id=NEW.tenant_id AND role IN ('tenant_admin','receptionist','shopkeeper');
  IF used>=cap THEN RAISE EXCEPTION 'staff_cap_reached'; END IF;
  RETURN NEW;
END $$;