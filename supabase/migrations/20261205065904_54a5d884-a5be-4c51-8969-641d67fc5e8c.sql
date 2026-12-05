ALTER FUNCTION public.can_view_accounting(uuid) SECURITY INVOKER;
ALTER FUNCTION public.can_manage_accounting(uuid) SECURITY INVOKER;
GRANT EXECUTE ON FUNCTION public.can_view_accounting(uuid), public.can_manage_accounting(uuid) TO authenticated;

DO $migration$
DECLARE r record; sql_text text;
BEGIN
  FOR r IN SELECT p.oid, p.proname FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN ('open_shift','close_shift','compute_entry_fee','active_membership_for','adjust_stock','count_stock','receive_stock') LOOP
    sql_text := pg_get_functiondef(r.oid);
    IF r.proname IN ('open_shift','close_shift','adjust_stock','count_stock','receive_stock') THEN
      sql_text := regexp_replace(sql_text, '\mbegin\M', E'BEGIN\n IF NOT public.can_manage_accounting() THEN RAISE EXCEPTION ''not_authorized''; END IF;', 'i');
    ELSE
      sql_text := regexp_replace(sql_text, '\mbegin\M', E'BEGIN\n IF NOT public.can_view_accounting() AND NOT public.is_my_customer(_customer_id) THEN RAISE EXCEPTION ''not_authorized''; END IF;', 'i');
    END IF;
    IF r.proname = 'close_shift' THEN
      sql_text := replace(sql_text, 'if not found then raise exception ''session_not_found''; end if;', 'if not found then raise exception ''session_not_found''; end if; IF row.tenant_id IS DISTINCT FROM public.current_tenant_id() THEN RAISE EXCEPTION ''not_authorized''; END IF;');
    END IF;
    EXECUTE sql_text;
  END LOOP;
END $migration$;

DO $migration$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname, tablename FROM pg_policies WHERE schemaname='public' AND tablename IN ('memberships','visit_charges','products','packages','stock_movements','entry_fees','entry_fee_discounts') AND cmd='SELECT' AND policyname NOT LIKE '%self%' LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I USING (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id)))', r.policyname, r.tablename);
  END LOOP;
  FOR r IN SELECT policyname, tablename, cmd FROM pg_policies WHERE schemaname='public' AND tablename IN ('memberships','visit_charges','products','packages','stock_movements','entry_fees','entry_fee_discounts') AND cmd IN ('INSERT','UPDATE','DELETE') AND permissive='PERMISSIVE' LOOP
    IF r.cmd='INSERT' THEN
      EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))',r.policyname,r.tablename);
    ELSIF r.cmd='UPDATE' THEN
      EXECUTE format('ALTER POLICY %I ON public.%I USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id)) WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))',r.policyname,r.tablename);
    ELSE
      EXECUTE format('ALTER POLICY %I ON public.%I USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))',r.policyname,r.tablename);
    END IF;
  END LOOP;
END $migration$;
