-- Historical attribution must survive permanent Auth-account deletion.
ALTER TABLE public.profiles DROP CONSTRAINT profiles_id_fkey;
DO $migration$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.conrelid::regclass AS tbl, c.conname, a.attname
    FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
    WHERE c.contype='f' AND c.confrelid='auth.users'::regclass
      AND c.connamespace='public'::regnamespace
      AND c.confdeltype IN ('a','r') AND array_length(c.conkey,1)=1
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',r.tbl,r.conname);
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.profiles(id) ON DELETE RESTRICT',r.tbl,r.conname,r.attname);
  END LOOP;
END $migration$;
CREATE OR REPLACE FUNCTION public.guard_staff_auth_deletion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE r record;
BEGIN
  FOR r IN SELECT DISTINCT tenant_id FROM public.user_roles WHERE user_id=OLD.id AND tenant_id IS NOT NULL ORDER BY tenant_id LOOP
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
CREATE OR REPLACE FUNCTION public.anonymize_deleted_auth_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
BEGIN
  UPDATE public.profiles SET active=false, full_name=NULL, phone=NULL, avatar_url=NULL,
    address=NULL, city=NULL, postal_code=NULL, dob=NULL, gender=NULL,
    emergency_contact_name=NULL, emergency_contact_phone=NULL, medical_notes=NULL,
    swim_level=NULL, admin_notes=NULL WHERE id=OLD.id;
  RETURN OLD;
END $function$;
REVOKE ALL ON FUNCTION public.guard_staff_auth_deletion() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.anonymize_deleted_auth_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_staff_auth_deletion BEFORE DELETE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.guard_staff_auth_deletion();
CREATE TRIGGER anonymize_deleted_auth_profile AFTER DELETE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.anonymize_deleted_auth_profile();
-- Retire the role-only deletion path so clients must use the authenticated Edge Function.
REVOKE ALL ON FUNCTION public.admin_remove_staff(uuid) FROM PUBLIC, anon, authenticated;