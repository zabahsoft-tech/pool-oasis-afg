CREATE OR REPLACE FUNCTION public.checkin_individual_keys(_assignments jsonb,_use_membership boolean DEFAULT true,_pay_now boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE t uuid:=public.current_tenant_id(); a jsonb; r jsonb; visits jsonb:='[]'; sales jsonb:='[]';
BEGIN
 IF auth.uid() IS NULL OR t IS NULL OR NOT public.can_manage_accounting(t) THEN RAISE EXCEPTION 'permission_denied'; END IF;
 IF jsonb_typeof(_assignments) IS DISTINCT FROM 'array' OR jsonb_array_length(_assignments)=0 OR jsonb_array_length(_assignments)>100 THEN RAISE EXCEPTION 'invalid_group'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(_assignments) x GROUP BY x->>'key_id' HAVING count(*)>1) OR EXISTS(SELECT 1 FROM jsonb_array_elements(_assignments) x GROUP BY x->>'customer_id' HAVING count(*)>1) THEN RAISE EXCEPTION 'invalid_group'; END IF;
 PERFORM id FROM public.pool_keys WHERE tenant_id=t AND id IN (SELECT (x->>'key_id')::uuid FROM jsonb_array_elements(_assignments) x) ORDER BY id FOR UPDATE;
 FOR a IN SELECT value FROM jsonb_array_elements(_assignments) LOOP
  r:=public.checkin_visit_group(ARRAY[(a->>'customer_id')::uuid],(a->>'key_id')::uuid,NULL,_use_membership,_pay_now,false);
  visits:=visits||(r->'visit_ids'); sales:=sales||(r->'sale_ids');
 END LOOP;
 RETURN jsonb_build_object('visit_ids',visits,'sale_ids',sales);
END $$;
REVOKE ALL ON FUNCTION public.checkin_individual_keys(jsonb,boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.checkin_individual_keys(jsonb,boolean,boolean) TO authenticated,service_role;