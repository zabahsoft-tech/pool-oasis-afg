CREATE OR REPLACE FUNCTION public.checkin_visit_group(_customers uuid[], _key_id uuid, _locker_id uuid DEFAULT NULL, _use_membership boolean DEFAULT true, _pay_now boolean DEFAULT true, _share_existing boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); c uuid; k public.pool_keys; m public.memberships; fee integer; v uuid; s uuid; visits jsonb:='[]'; receipts jsonb:='[]';
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF coalesce(cardinality(_customers),0)=0 OR cardinality(_customers)>100 OR EXISTS(SELECT 1 FROM unnest(_customers) x GROUP BY x HAVING count(*)>1) OR array_position(_customers,NULL) IS NOT NULL THEN RAISE EXCEPTION 'invalid_group'; END IF;
 SELECT * INTO k FROM public.pool_keys WHERE id=_key_id AND tenant_id=t FOR UPDATE;
 IF NOT FOUND OR (_share_existing AND (k.status<>'assigned' OR NOT EXISTS(SELECT 1 FROM public.visits WHERE key_id=k.id AND tenant_id=t AND exit_time IS NULL))) OR (NOT _share_existing AND k.status<>'available') THEN RAISE EXCEPTION 'key_unavailable'; END IF;
 IF _locker_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.lockers WHERE id=_locker_id AND tenant_id=t AND status='available') AND NOT (_share_existing AND EXISTS(SELECT 1 FROM public.visits WHERE key_id=k.id AND tenant_id=t AND locker_id=_locker_id AND exit_time IS NULL)) THEN RAISE EXCEPTION 'locker_unavailable'; END IF;
 PERFORM id FROM public.customers WHERE id=ANY(_customers) AND tenant_id=t ORDER BY id FOR UPDATE;
 FOREACH c IN ARRAY _customers LOOP
  IF NOT EXISTS(SELECT 1 FROM public.customers WHERE id=c AND tenant_id=t AND status='active') THEN RAISE EXCEPTION 'customer_not_found'; END IF;
  IF EXISTS(SELECT 1 FROM public.visits WHERE customer_id=c AND tenant_id=t AND exit_time IS NULL) THEN RAISE EXCEPTION 'customer_already_inside'; END IF;
  m:=NULL; IF _use_membership THEN m:=public.active_membership_for(c); END IF;
  fee:=CASE WHEN m.id IS NOT NULL THEN 0 ELSE coalesce((public.compute_entry_fee(c)->>'final')::integer,0) END;
  INSERT INTO public.visits(tenant_id,customer_id,key_id,locker_id,operator_id,membership_id,payment_due) VALUES(t,c,k.id,_locker_id,auth.uid(),m.id,fee>0) RETURNING id INTO v;
  visits:=visits||jsonb_build_array(v);
  IF fee>0 AND _pay_now THEN
   s:=public.create_pos_sale(c,'cash',0,jsonb_build_array(jsonb_build_object('kind','entry','qty',1,'unit_price',fee)),'{}',v);
   receipts:=receipts||jsonb_build_array(s);
   INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(t,auth.uid(),'visit_entrance_payment','visits',jsonb_build_object('visit_id',v,'sale_id',s));
  END IF;
 END LOOP;
 RETURN jsonb_build_object('visit_ids',visits,'sale_ids',receipts);
END $$;
REVOKE ALL ON FUNCTION public.checkin_visit_group(uuid[],uuid,uuid,boolean,boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.checkin_visit_group(uuid[],uuid,uuid,boolean,boolean,boolean) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.protect_visit_payment_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.can_manage_accounting(OLD.tenant_id) AND (NEW.payment_due IS DISTINCT FROM OLD.payment_due OR NEW.membership_id IS DISTINCT FROM OLD.membership_id) THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF OLD.exit_time IS NULL AND NEW.exit_time IS NOT NULL AND (NEW.payment_due OR EXISTS(SELECT 1 FROM public.visit_charges WHERE visit_id=OLD.id AND tenant_id=OLD.tenant_id AND settled_sale_id IS NULL)) THEN RAISE EXCEPTION 'visit_has_unpaid_balance'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_visit_payment_changes() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.checkout_visit(_visit_id uuid,_payment_method public.payment_method) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); v public.visits; ch record; items jsonb:='[]'; ids uuid[]:='{}'; amount integer:=0; s uuid;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF _payment_method IS NULL THEN RAISE EXCEPTION 'payment_method_required'; END IF;
 SELECT * INTO v FROM public.visits WHERE id=_visit_id AND tenant_id=t FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'visit_not_found'; END IF;
 IF v.exit_time IS NOT NULL THEN RAISE EXCEPTION 'visit_already_closed'; END IF;
 FOR ch IN SELECT * FROM public.visit_charges WHERE visit_id=v.id AND tenant_id=t AND settled_sale_id IS NULL ORDER BY created_at,id FOR UPDATE LOOP
  items:=items||jsonb_build_array(jsonb_build_object('kind',CASE WHEN ch.kind='package' THEN 'membership' ELSE 'product' END,'product_id',ch.product_id,'package_id',ch.package_id,'qty',ch.qty,'unit_price',ch.unit_price));
  ids:=array_append(ids,ch.id);
 END LOOP;
 IF v.payment_due THEN amount:=coalesce((public.compute_entry_fee(v.customer_id)->>'final')::integer,0); END IF;
 IF amount>0 THEN items:=items||jsonb_build_array(jsonb_build_object('kind','entry','qty',1,'unit_price',amount)); END IF;
 IF jsonb_array_length(items)>0 THEN s:=public.create_pos_sale(v.customer_id,_payment_method,0,items,ids,CASE WHEN amount>0 THEN v.id ELSE NULL END); END IF;
 UPDATE public.visits SET exit_time=now(),payment_due=false WHERE id=v.id AND tenant_id=t;
 INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(t,auth.uid(),'visit_checkout_completed','visits',jsonb_build_object('visit_id',v.id,'sale_id',s));
 RETURN s;
END $$;
REVOKE ALL ON FUNCTION public.checkout_visit(uuid,public.payment_method) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.checkout_visit(uuid,public.payment_method) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.checkout_visit_group(_visit_ids uuid[],_payment_method public.payment_method) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); v uuid; s uuid; sales jsonb:='[]';
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF coalesce(cardinality(_visit_ids),0)=0 OR cardinality(_visit_ids)>100 OR array_position(_visit_ids,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(_visit_ids) x)<>cardinality(_visit_ids) THEN RAISE EXCEPTION 'invalid_group'; END IF;
 PERFORM id FROM public.visits WHERE tenant_id=t AND id=ANY(_visit_ids) ORDER BY id FOR UPDATE;
 FOREACH v IN ARRAY _visit_ids LOOP
  s:=public.checkout_visit(v,_payment_method);
  IF s IS NOT NULL THEN sales:=sales||jsonb_build_array(s); END IF;
 END LOOP;
 RETURN jsonb_build_object('visit_ids',to_jsonb(_visit_ids),'sale_ids',sales);
END $$;
REVOKE ALL ON FUNCTION public.checkout_visit_group(uuid[],public.payment_method) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.checkout_visit_group(uuid[],public.payment_method) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.visit_account(_visit_ids uuid[]) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); result jsonb;
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF coalesce(cardinality(_visit_ids),0)=0 OR cardinality(_visit_ids)>100 OR (SELECT count(*) FROM public.visits WHERE tenant_id=t AND id=ANY(_visit_ids))<>cardinality(_visit_ids) THEN RAISE EXCEPTION 'visit_not_found'; END IF;
 SELECT jsonb_agg(jsonb_build_object('id',v.id,'customer',c.full_name,'member_code',c.member_code,'key',k.key_code,'locker',l.code,'entry_time',v.entry_time,'exit_time',v.exit_time,'membership',v.membership_id IS NOT NULL,'entry_due',CASE WHEN v.payment_due THEN coalesce((public.compute_entry_fee(c.id)->>'final')::integer,0) ELSE 0 END,'payment_due',v.payment_due,'charges',coalesce((SELECT jsonb_agg(to_jsonb(ch) ORDER BY ch.created_at) FROM public.visit_charges ch WHERE ch.visit_id=v.id AND ch.tenant_id=t),'[]'::jsonb),'sales',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'total',s.total,'payment_method',s.payment_method,'created_at',s.created_at,'items',coalesce((SELECT jsonb_agg(jsonb_build_object('name',coalesce(p.name,pkg.name,si.kind::text),'qty',si.qty,'unit_price',si.unit_price,'line_total',si.line_total,'kind',si.kind)) FROM public.sale_items si LEFT JOIN public.products p ON p.id=si.product_id LEFT JOIN public.packages pkg ON pkg.id=si.package_id WHERE si.sale_id=s.id AND si.tenant_id=t),'[]'::jsonb))) FROM public.sales s WHERE s.tenant_id=t AND s.status='completed' AND (s.id IN (SELECT settled_sale_id FROM public.visit_charges WHERE visit_id=v.id AND tenant_id=t) OR s.id IN (SELECT (details->>'sale_id')::uuid FROM public.audit_logs WHERE tenant_id=t AND module='visits' AND details->>'visit_id'=v.id::text AND action IN ('visit_entrance_payment','visit_checkout_completed') AND details->>'sale_id' IS NOT NULL) OR (s.customer_id=v.customer_id AND s.created_at BETWEEN v.entry_time-interval '5 minutes' AND coalesce(v.exit_time,now())+interval '5 minutes'))),'[]'::jsonb))) INTO result FROM public.visits v JOIN public.customers c ON c.id=v.customer_id JOIN public.pool_keys k ON k.id=v.key_id LEFT JOIN public.lockers l ON l.id=v.locker_id WHERE v.tenant_id=t AND v.id=ANY(_visit_ids);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.visit_account(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.visit_account(uuid[]) TO authenticated,service_role;