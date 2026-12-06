CREATE OR REPLACE FUNCTION public.manage_unpaid_visit_charge(_charge_id uuid, _reason text, _delete boolean DEFAULT false, _qty integer DEFAULT NULL, _unit_price integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE charge public.visit_charges%rowtype;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
 IF length(trim(coalesce(_reason,''))) < 3 THEN RAISE EXCEPTION 'correction_reason_required'; END IF;
 SELECT * INTO charge FROM public.visit_charges WHERE id=_charge_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'charge_not_found'; END IF;
 IF charge.tenant_id IS DISTINCT FROM public.current_tenant_id() OR NOT public.can_manage_accounting(charge.tenant_id) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF charge.settled_sale_id IS NOT NULL THEN RAISE EXCEPTION 'charge_already_settled'; END IF;
 IF _delete IS NULL THEN RAISE EXCEPTION 'invalid_sale_item'; END IF;
 IF _delete THEN
  DELETE FROM public.visit_charges WHERE id=charge.id AND settled_sale_id IS NULL;
 ELSE
  IF _qty IS NULL OR _qty < 1 OR _unit_price IS NULL OR _unit_price < 0 OR (charge.kind='package' AND _qty<>1) THEN RAISE EXCEPTION 'invalid_sale_item'; END IF;
  UPDATE public.visit_charges SET qty=_qty,unit_price=_unit_price,line_total=_qty*_unit_price WHERE id=charge.id AND settled_sale_id IS NULL;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'charge_already_settled'; END IF;
 INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(charge.tenant_id,auth.uid(),CASE WHEN _delete THEN 'unpaid_charge_removed' ELSE 'unpaid_charge_edited' END,'payments',jsonb_build_object('charge_id',charge.id,'visit_id',charge.visit_id,'before',to_jsonb(charge),'qty',_qty,'unit_price',_unit_price,'reason',trim(_reason)));
 RETURN jsonb_build_object('chargeId',charge.id,'deleted',_delete);
END; $$;
REVOKE ALL ON FUNCTION public.manage_unpaid_visit_charge(uuid,text,boolean,integer,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.manage_unpaid_visit_charge(uuid,text,boolean,integer,integer) TO authenticated,service_role;