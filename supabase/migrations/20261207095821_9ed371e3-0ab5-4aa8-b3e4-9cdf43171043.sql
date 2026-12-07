CREATE OR REPLACE FUNCTION public.guard_open_visit_charge() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v public.visits;
BEGIN
 SELECT * INTO v FROM public.visits WHERE id=NEW.visit_id AND tenant_id=NEW.tenant_id FOR UPDATE;
 IF NOT FOUND OR v.exit_time IS NOT NULL THEN RAISE EXCEPTION 'visit_not_open'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_open_visit_charge() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_open_visit_charge BEFORE INSERT ON public.visit_charges FOR EACH ROW EXECUTE FUNCTION public.guard_open_visit_charge();