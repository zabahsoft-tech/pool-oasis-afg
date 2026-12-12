-- Notification content is server-owned; clients can only mark read.
REVOKE UPDATE ON public.system_notifications FROM authenticated;
GRANT UPDATE(read_at) ON public.system_notifications TO authenticated;
CREATE OR REPLACE FUNCTION public.notify_dispatch_outbound() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE headers jsonb := coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
  auth_header text := headers->>'authorization';
BEGIN
  IF auth.uid() IS NULL OR auth_header IS NULL THEN RETURN NEW; END IF;
  PERFORM extensions.http_post(
    url := 'https://grreugmamihpgfmgqkyu.supabase.co/functions/v1/notify-dispatch',
    headers := jsonb_build_object('Content-Type','application/json','Authorization',auth_header),
    body := jsonb_build_object('notification_id',NEW.id)
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.notify_dispatch_outbound() FROM public, anon, authenticated;

-- Ensure each saved tab line can authorize its price only once.
DO $mig$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.create_pos_sale'::regproc);
  d := replace(d, '  changed_count integer;', '  changed_count integer; matched_charge uuid; consumed_charges uuid[] := ''{}'';');
  d := replace(d, '  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP', $a$  PERFORM 1 FROM public.visits v WHERE v.id IN (
    SELECT visit_id FROM public.visit_charges WHERE id = ANY(coalesce(_tab_charge_ids,'{}'))
  ) ORDER BY v.id FOR UPDATE;
  PERFORM 1 FROM public.visit_charges WHERE id = ANY(coalesce(_tab_charge_ids,'{}')) ORDER BY id FOR UPDATE;
  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP$a$);
  d := replace(d, $a$    IF NOT public.pos_line_price_ok(checkout_tenant_id, _customer_id, item_kind, item, item_price, _tab_charge_ids) THEN$a$, $a$    matched_charge := NULL;
    SELECT ch.id INTO matched_charge FROM public.visit_charges ch JOIN public.visits v ON v.id=ch.visit_id
      WHERE ch.id=ANY(coalesce(_tab_charge_ids,'{}')) AND NOT ch.id=ANY(consumed_charges)
        AND ch.tenant_id=checkout_tenant_id AND v.customer_id=_customer_id AND v.exit_time IS NULL
        AND ch.settled_sale_id IS NULL AND ch.qty=item_qty AND ch.unit_price=item_price
        AND CASE WHEN item_kind='product' THEN ch.product_id=(item->>'product_id')::uuid
          WHEN item_kind='membership' THEN ch.package_id=(item->>'package_id')::uuid ELSE false END
      ORDER BY ch.id LIMIT 1;
    IF matched_charge IS NOT NULL THEN consumed_charges:=array_append(consumed_charges,matched_charge); END IF;
    IF matched_charge IS NULL AND NOT public.pos_line_price_ok(checkout_tenant_id, _customer_id, item_kind, item, item_price, '{}') THEN$a$);
  d := replace(d, $a$  PERFORM set_config('app.pos_trusted_membership_price', '', true);$a$, $a$  IF coalesce(cardinality(_tab_charge_ids),0) <> cardinality(consumed_charges) THEN RAISE EXCEPTION 'visit_charges_changed'; END IF;
  PERFORM set_config('app.pos_trusted_membership_price', '', true);$a$);
  IF position('matched_charge IS NULL' in d)=0 THEN RAISE EXCEPTION 'tab_validation_patch_failed'; END IF;
  EXECUTE d;
END $mig$;