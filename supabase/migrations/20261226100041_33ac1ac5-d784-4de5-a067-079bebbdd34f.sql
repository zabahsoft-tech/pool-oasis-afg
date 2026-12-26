CREATE OR REPLACE FUNCTION public.guard_pos_module_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public, pg_catalog
AS $$
DECLARE pool_id uuid; active boolean;
BEGIN
 pool_id:=CASE WHEN TG_OP='DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END;
 IF TG_OP='DELETE' AND public.super_admin_maintenance_allowed(pool_id) THEN RETURN OLD; END IF;
 IF TG_TABLE_NAME='cashbox_sessions' THEN
  IF NEW.status<>'open' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.status='open' THEN RETURN NEW; END IF;
 END IF;
 SELECT pos_enabled INTO active FROM public.tenants WHERE id=pool_id FOR UPDATE;
 IF active IS DISTINCT FROM true THEN RAISE EXCEPTION 'pos_disabled'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;