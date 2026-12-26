CREATE OR REPLACE FUNCTION public.guard_pos_module_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE pool_id uuid; active boolean;
BEGIN
 pool_id:=CASE WHEN TG_OP='DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END;
 -- Confirmed super-admin delete/reset clears stock with UPDATEs as well as DELETEs.
 IF public.super_admin_maintenance_allowed(pool_id) THEN
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
 END IF;
 IF TG_TABLE_NAME='cashbox_sessions' THEN
  IF NEW.status<>'open' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.status='open' THEN RETURN NEW; END IF;
 END IF;
 SELECT pos_enabled INTO active FROM public.tenants WHERE id=pool_id FOR UPDATE;
 IF active IS DISTINCT FROM true THEN RAISE EXCEPTION 'pos_disabled'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.guard_pool_subscription_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE tid uuid;
BEGIN
 IF TG_TABLE_NAME='tenants' THEN
  IF auth.uid() IS NULL OR public.is_super_admin() THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  tid:=OLD.id;
 ELSIF TG_OP='DELETE' THEN tid:=OLD.tenant_id;
 ELSE tid:=NEW.tenant_id; END IF;
 -- Confirmed super-admin delete/reset of this exact pool: cleanup removes and
 -- zeroes tenant records and writes its audit row. The flags are transaction
 -- local and set only inside those functions; this is not a general
 -- service-role or expired-plan write bypass.
 IF public.super_admin_maintenance_allowed(tid) THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
 END IF;
 IF tid IS NOT NULL AND NOT coalesce(public.subscription_allows_writes(tid),false) THEN RAISE EXCEPTION 'plan_expired_read_only'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $function$;