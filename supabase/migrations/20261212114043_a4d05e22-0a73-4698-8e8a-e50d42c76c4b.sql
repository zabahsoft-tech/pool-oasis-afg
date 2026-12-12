ALTER TABLE public.rental_items ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE OR REPLACE FUNCTION private.delete_rental_item(_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE t uuid := public.current_tenant_id(); r public.rental_items; outcome text;
BEGIN
  IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
  SELECT * INTO r FROM public.rental_items WHERE id = _id AND tenant_id = t AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'rental_not_found'; END IF;
  IF r.used_qty > 0 OR EXISTS (SELECT 1 FROM public.equipment_rentals WHERE item_id = r.id AND returned_at IS NULL) THEN
    RAISE EXCEPTION 'rental_item_in_use';
  END IF;
  IF EXISTS (SELECT 1 FROM public.equipment_rentals WHERE item_id = r.id) THEN
    outcome := 'archived';
  ELSE
    BEGIN
      DELETE FROM public.rental_items WHERE id = r.id;
      DELETE FROM public.products WHERE id = r.product_id AND rental_only;
      outcome := 'deleted';
    EXCEPTION WHEN foreign_key_violation THEN
      outcome := 'archived';
    END;
  END IF;
  IF outcome = 'archived' THEN
    -- Past rentals and bills keep pointing at this item, so hide it instead of erasing history.
    UPDATE public.rental_items SET deleted_at = now(), active = false WHERE id = r.id;
  END IF;
  INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details)
    VALUES (t, auth.uid(), 'rental_item_deleted', 'pos', jsonb_build_object('item_id', r.id, 'name', r.name, 'outcome', outcome));
  RETURN outcome;
END $$;

CREATE OR REPLACE FUNCTION public.delete_rental_item(_id uuid)
RETURNS text
LANGUAGE sql
SET search_path TO 'public'
AS $$ SELECT private.delete_rental_item(_id) $$;

REVOKE EXECUTE ON FUNCTION private.delete_rental_item(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_rental_item(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.delete_rental_item(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_rental_item(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.save_rental_item(_id uuid, _name text, _total_qty integer, _price integer, _active boolean DEFAULT true)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t uuid:=public.current_tenant_id(); r public.rental_items; p uuid;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF _name IS NULL OR length(trim(_name))=0 OR _total_qty IS NULL OR _total_qty<0 OR _price IS NULL OR _price<0 OR _active IS NULL THEN RAISE EXCEPTION 'invalid_rental_inventory'; END IF;
 IF _id IS NULL THEN
 INSERT INTO public.products(tenant_id,name,category,price,stock_qty,active,rental_only) VALUES(t,trim(_name),'service',_price,NULL,false,true) RETURNING id INTO p;
 INSERT INTO public.rental_items(tenant_id,product_id,name,total_qty,price,active) VALUES(t,p,trim(_name),_total_qty,_price,_active) RETURNING * INTO r;
 ELSE
 SELECT * INTO r FROM public.rental_items WHERE id=_id AND tenant_id=t AND deleted_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'rental_not_found'; END IF;
 IF _total_qty<r.used_qty THEN RAISE EXCEPTION 'rental_quantity_in_use'; END IF;
 UPDATE public.rental_items SET name=trim(_name),total_qty=_total_qty,price=_price,active=_active WHERE id=r.id;
 UPDATE public.products SET name=trim(_name),price=_price WHERE id=r.product_id;
 END IF;
 INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(t,auth.uid(),'rental_item_saved','pos',jsonb_build_object('item_id',r.id,'total_qty',_total_qty,'price',_price));
 RETURN r.id;
END $function$;