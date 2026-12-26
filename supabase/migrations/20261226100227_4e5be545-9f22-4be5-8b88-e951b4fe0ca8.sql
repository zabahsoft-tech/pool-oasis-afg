CREATE OR REPLACE FUNCTION public.guard_pool_subscription_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public
AS $$
DECLARE tid uuid;
BEGIN
 IF TG_TABLE_NAME='tenants' THEN
  IF auth.uid() IS NULL OR public.is_super_admin() THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  tid:=OLD.id;
 ELSIF TG_OP='DELETE' THEN tid:=OLD.tenant_id;
 ELSE tid:=NEW.tenant_id; END IF;
 -- Maintenance removes tenant records and writes its authoritative audit row.
 -- This is not a general service-role or expired-plan write bypass.
 IF (TG_OP='DELETE' OR TG_TABLE_NAME='super_admin_actions')
   AND public.super_admin_maintenance_allowed(tid) THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
 END IF;
 IF tid IS NOT NULL AND NOT coalesce(public.subscription_allows_writes(tid),false) THEN RAISE EXCEPTION 'plan_expired_read_only'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;