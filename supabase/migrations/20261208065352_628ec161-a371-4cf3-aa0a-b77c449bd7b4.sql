CREATE OR REPLACE FUNCTION public.prevent_duplicate_active_package()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' OR NEW.package_id IS DISTINCT FROM OLD.package_id THEN
  IF NOT EXISTS (SELECT 1 FROM public.packages WHERE id=NEW.package_id AND tenant_id=NEW.tenant_id AND active=true) THEN RAISE EXCEPTION 'package_not_available'; END IF;
 END IF;
 IF NEW.status <> 'active' OR (NEW.expires_at IS NOT NULL AND NEW.expires_at<=now()) OR (NEW.entries_total IS NOT NULL AND NEW.entries_used>=NEW.entries_total) THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND NEW.customer_id=OLD.customer_id AND NEW.package_id=OLD.package_id AND OLD.status='active' AND (OLD.expires_at IS NULL OR OLD.expires_at>now()) AND (OLD.entries_total IS NULL OR OLD.entries_used<OLD.entries_total) THEN RETURN NEW; END IF;
 PERFORM 1 FROM public.customers WHERE id=NEW.customer_id AND tenant_id=NEW.tenant_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
 IF EXISTS (SELECT 1 FROM public.memberships m WHERE m.customer_id=NEW.customer_id AND m.tenant_id=NEW.tenant_id AND m.id<>NEW.id AND m.status='active' AND (m.expires_at IS NULL OR m.expires_at>now()) AND (m.entries_total IS NULL OR m.entries_used<m.entries_total)) THEN RAISE EXCEPTION 'membership_already_active'; END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.prevent_duplicate_active_package() FROM PUBLIC, anon, authenticated;
DROP TRIGGER memberships_no_duplicate_active ON public.memberships;
CREATE TRIGGER memberships_no_duplicate_active BEFORE INSERT OR UPDATE OF customer_id, package_id, status, expires_at, entries_total, entries_used ON public.memberships FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_active_package();

CREATE OR REPLACE FUNCTION public.purchase_customer_membership(_customer_id uuid, _package_id uuid, _discount_percent numeric, _payment_method public.payment_method)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE p public.packages; sale_id uuid; net_price integer; t uuid := public.current_tenant_id();
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF _discount_percent IS NULL OR _discount_percent::text IN ('NaN','Infinity','-Infinity') OR _discount_percent<0 OR _discount_percent>100 THEN RAISE EXCEPTION 'invalid_discount'; END IF;
 PERFORM 1 FROM public.customers WHERE id=_customer_id AND tenant_id=t AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'customer_not_found'; END IF;
 SELECT * INTO p FROM public.packages WHERE id=_package_id AND tenant_id=t AND active=true FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'package_not_available'; END IF;
 net_price := round(p.price*(1-_discount_percent/100))::integer;
 sale_id := public.create_pos_sale(_customer_id, _payment_method, 0, jsonb_build_array(jsonb_build_object('kind','membership','package_id',p.id,'qty',1,'unit_price',net_price)));
 UPDATE public.memberships SET discount_percent_snapshot=_discount_percent WHERE id IN (SELECT membership_id FROM public.sale_items WHERE sale_items.sale_id=purchase_customer_membership.sale_id AND membership_id IS NOT NULL);
 RETURN sale_id;
END $$;
REVOKE ALL ON FUNCTION public.purchase_customer_membership(uuid,uuid,numeric,public.payment_method) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purchase_customer_membership(uuid,uuid,numeric,public.payment_method) TO authenticated, service_role;