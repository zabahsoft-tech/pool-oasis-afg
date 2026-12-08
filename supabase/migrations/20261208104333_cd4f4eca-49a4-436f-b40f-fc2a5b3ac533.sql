ALTER TABLE public.products ADD COLUMN rental_only boolean NOT NULL DEFAULT false;
CREATE TABLE public.rental_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id), product_id uuid NOT NULL UNIQUE REFERENCES public.products(id), name text NOT NULL, total_qty integer NOT NULL, used_qty integer NOT NULL DEFAULT 0, price integer NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.rental_items TO authenticated;
GRANT ALL ON public.rental_items TO service_role;
ALTER TABLE public.rental_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY rental_items_read ON public.rental_items FOR SELECT TO authenticated USING (tenant_id=public.current_tenant_id() AND public.can_view_accounting(tenant_id));
CREATE TABLE public.equipment_rentals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id), item_id uuid NOT NULL REFERENCES public.rental_items(id), visit_id uuid NOT NULL REFERENCES public.visits(id), charge_id uuid NOT NULL UNIQUE REFERENCES public.visit_charges(id) ON DELETE CASCADE, qty integer NOT NULL, returned_at timestamptz, operator_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.equipment_rentals TO authenticated;
GRANT ALL ON public.equipment_rentals TO service_role;
ALTER TABLE public.equipment_rentals ENABLE ROW LEVEL SECURITY;
CREATE POLICY equipment_rentals_read ON public.equipment_rentals FOR SELECT TO authenticated USING (tenant_id=public.current_tenant_id() AND public.can_view_accounting(tenant_id));
CREATE INDEX rental_items_tenant_idx ON public.rental_items(tenant_id);
CREATE INDEX equipment_rentals_visit_idx ON public.equipment_rentals(visit_id);
CREATE INDEX equipment_rentals_item_idx ON public.equipment_rentals(item_id);
CREATE INDEX equipment_rentals_tenant_idx ON public.equipment_rentals(tenant_id);
CREATE FUNCTION public.validate_rental_inventory() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.total_qty < 0 OR NEW.used_qty < 0 OR NEW.used_qty > NEW.total_qty OR NEW.price < 0 OR length(trim(NEW.name))=0 THEN RAISE EXCEPTION 'invalid_rental_inventory'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER validate_rental_inventory BEFORE INSERT OR UPDATE ON public.rental_items FOR EACH ROW EXECUTE FUNCTION public.validate_rental_inventory();
CREATE TRIGGER rental_items_updated BEFORE UPDATE ON public.rental_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER equipment_rentals_updated BEFORE UPDATE ON public.equipment_rentals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_subscription_read_only BEFORE INSERT OR UPDATE OR DELETE ON public.rental_items FOR EACH ROW EXECUTE FUNCTION public.enforce_subscription_read_only();
CREATE TRIGGER trg_subscription_read_only BEFORE INSERT OR UPDATE OR DELETE ON public.equipment_rentals FOR EACH ROW EXECUTE FUNCTION public.enforce_subscription_read_only();
CREATE FUNCTION public.save_rental_item(_id uuid, _name text, _total_qty integer, _price integer, _active boolean DEFAULT true) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); r public.rental_items; p uuid;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF _name IS NULL OR length(trim(_name))=0 OR _total_qty IS NULL OR _total_qty<0 OR _price IS NULL OR _price<0 OR _active IS NULL THEN RAISE EXCEPTION 'invalid_rental_inventory'; END IF;
 IF _id IS NULL THEN
 INSERT INTO public.products(tenant_id,name,category,price,stock_qty,active,rental_only) VALUES(t,trim(_name),'service',_price,NULL,false,true) RETURNING id INTO p;
 INSERT INTO public.rental_items(tenant_id,product_id,name,total_qty,price,active) VALUES(t,p,trim(_name),_total_qty,_price,_active) RETURNING * INTO r;
 ELSE
 SELECT * INTO r FROM public.rental_items WHERE id=_id AND tenant_id=t FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'rental_not_found'; END IF;
 IF _total_qty<r.used_qty THEN RAISE EXCEPTION 'rental_quantity_in_use'; END IF;
 UPDATE public.rental_items SET name=trim(_name),total_qty=_total_qty,price=_price,active=_active WHERE id=r.id;
 UPDATE public.products SET name=trim(_name),price=_price WHERE id=r.product_id;
 END IF;
 INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(t,auth.uid(),'rental_item_saved','pos',jsonb_build_object('item_id',r.id,'total_qty',_total_qty,'price',_price));
 RETURN r.id;
END $$;
CREATE FUNCTION public.issue_equipment_rental(_visit_id uuid,_item_id uuid,_qty integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); v public.visits; r public.rental_items; c uuid; rental uuid;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF _qty IS NULL OR _qty<1 THEN RAISE EXCEPTION 'invalid_rental_inventory'; END IF;
 SELECT * INTO v FROM public.visits WHERE id=_visit_id AND tenant_id=t AND exit_time IS NULL FOR UPDATE;
 IF NOT FOUND OR v.key_id IS NULL THEN RAISE EXCEPTION 'rental_open_key_required'; END IF;
 SELECT * INTO r FROM public.rental_items WHERE id=_item_id AND tenant_id=t AND active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'rental_not_found'; END IF;
 IF _qty>r.total_qty-r.used_qty THEN RAISE EXCEPTION 'rental_insufficient_quantity'; END IF;
 INSERT INTO public.visit_charges(tenant_id,visit_id,kind,product_id,name,qty,unit_price,line_total,operator_id) VALUES(t,v.id,'product',r.product_id,r.name,_qty,r.price,_qty*r.price,auth.uid()) RETURNING id INTO c;
 INSERT INTO public.equipment_rentals(tenant_id,item_id,visit_id,charge_id,qty,operator_id) VALUES(t,r.id,v.id,c,_qty,auth.uid()) RETURNING id INTO rental;
 UPDATE public.rental_items SET used_qty=used_qty+_qty WHERE id=r.id;
 INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(t,auth.uid(),'equipment_rented','pos',jsonb_build_object('rental_id',rental,'visit_id',v.id,'qty',_qty,'amount',_qty*r.price));
 RETURN rental;
END $$;
CREATE FUNCTION public.return_equipment_rental(_rental_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); r public.equipment_rentals;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 SELECT * INTO r FROM public.equipment_rentals WHERE id=_rental_id AND tenant_id=t;
 IF NOT FOUND THEN RAISE EXCEPTION 'rental_not_found'; END IF;
 PERFORM 1 FROM public.visits WHERE id=r.visit_id AND tenant_id=t FOR UPDATE;
 SELECT * INTO r FROM public.equipment_rentals WHERE id=_rental_id AND tenant_id=t FOR UPDATE;
 IF r.returned_at IS NOT NULL THEN RETURN; END IF;
 UPDATE public.rental_items SET used_qty=used_qty-r.qty WHERE id=r.item_id AND tenant_id=t;
 UPDATE public.equipment_rentals SET returned_at=now() WHERE id=r.id;
 INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(t,auth.uid(),'equipment_returned','pos',jsonb_build_object('rental_id',r.id,'qty',r.qty));
END $$;
CREATE FUNCTION public.return_equipment_on_exit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record;
BEGIN
 IF OLD.exit_time IS NULL AND NEW.exit_time IS NOT NULL THEN
 IF EXISTS(SELECT 1 FROM public.equipment_rentals er JOIN public.visit_charges c ON c.id=er.charge_id WHERE er.visit_id=NEW.id AND c.settled_sale_id IS NULL) THEN RAISE EXCEPTION 'rental_payment_required'; END IF;
 FOR r IN SELECT item_id,sum(qty)::integer qty FROM public.equipment_rentals WHERE visit_id=NEW.id AND returned_at IS NULL GROUP BY item_id ORDER BY item_id LOOP
 UPDATE public.rental_items SET used_qty=used_qty-r.qty WHERE id=r.item_id;
 END LOOP;
 UPDATE public.equipment_rentals SET returned_at=now() WHERE visit_id=NEW.id AND returned_at IS NULL;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER return_equipment_on_exit AFTER UPDATE OF exit_time ON public.visits FOR EACH ROW EXECUTE FUNCTION public.return_equipment_on_exit();
CREATE FUNCTION public.protect_rental_charge() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.equipment_rentals WHERE charge_id=OLD.id) THEN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'rental_charge_locked'; END IF;
 IF (NEW.qty,NEW.unit_price,NEW.line_total,NEW.visit_id,NEW.product_id,NEW.name,NEW.kind,NEW.tenant_id) IS DISTINCT FROM (OLD.qty,OLD.unit_price,OLD.line_total,OLD.visit_id,OLD.product_id,OLD.name,OLD.kind,OLD.tenant_id) THEN RAISE EXCEPTION 'rental_charge_locked'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER protect_rental_charge BEFORE UPDATE OR DELETE ON public.visit_charges FOR EACH ROW EXECUTE FUNCTION public.protect_rental_charge();
REVOKE ALL ON FUNCTION public.save_rental_item(uuid,text,integer,integer,boolean),public.issue_equipment_rental(uuid,uuid,integer),public.return_equipment_rental(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_rental_item(uuid,text,integer,integer,boolean),public.issue_equipment_rental(uuid,uuid,integer),public.return_equipment_rental(uuid) TO authenticated,service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rental_items,public.equipment_rentals;