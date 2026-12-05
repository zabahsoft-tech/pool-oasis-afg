DROP POLICY IF EXISTS "sales: tenant read" ON public.sales;
CREATE POLICY "sales: tenant read" ON public.sales FOR SELECT TO authenticated
USING (
  public.is_super_admin() OR (
    tenant_id = public.current_tenant_id()
    AND (public.can_view_accounting(tenant_id) OR operator_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "sale_items: tenant read" ON public.sale_items;
CREATE POLICY "sale_items: tenant read" ON public.sale_items FOR SELECT TO authenticated
USING (
  public.is_super_admin() OR (
    tenant_id = public.current_tenant_id()
    AND (
      public.can_view_accounting(tenant_id)
      OR EXISTS (
        SELECT 1 FROM public.sales s
        WHERE s.id = sale_items.sale_id AND s.operator_id = auth.uid()
      )
    )
  )
);

DROP POLICY IF EXISTS "cashbox: own or admin read" ON public.cashbox_sessions;
CREATE POLICY "cashbox: own or admin read" ON public.cashbox_sessions FOR SELECT TO authenticated
USING (
  public.is_super_admin() OR (
    tenant_id = public.current_tenant_id()
    AND (operator_id = auth.uid() OR public.can_view_accounting(tenant_id))
  )
);

DROP POLICY IF EXISTS "cashbox: own or admin update" ON public.cashbox_sessions;
CREATE POLICY "cashbox: own or admin update" ON public.cashbox_sessions FOR UPDATE TO authenticated
USING (
  tenant_id = public.current_tenant_id()
  AND (operator_id = auth.uid() OR public.can_manage_accounting(tenant_id))
)
WITH CHECK (
  tenant_id = public.current_tenant_id()
  AND (operator_id = auth.uid() OR public.can_manage_accounting(tenant_id))
);

DROP POLICY IF EXISTS "expenses tenant read" ON public.expenses;
CREATE POLICY "expenses tenant read" ON public.expenses FOR SELECT TO authenticated
USING (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id)));

DROP POLICY IF EXISTS "expenses admin/shopkeeper insert" ON public.expenses;
CREATE POLICY "expenses admin/shopkeeper insert" ON public.expenses FOR INSERT TO authenticated
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "expenses admin/shopkeeper update" ON public.expenses;
CREATE POLICY "expenses admin/shopkeeper update" ON public.expenses FOR UPDATE TO authenticated
USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "expenses admin delete" ON public.expenses;
CREATE POLICY "expenses admin delete" ON public.expenses FOR DELETE TO authenticated
USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "templates tenant read" ON public.expense_templates;
CREATE POLICY "templates tenant read" ON public.expense_templates FOR SELECT TO authenticated
USING (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id)));

DROP POLICY IF EXISTS "templates admin insert" ON public.expense_templates;
CREATE POLICY "templates admin insert" ON public.expense_templates FOR INSERT TO authenticated
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "templates admin update" ON public.expense_templates;
CREATE POLICY "templates admin update" ON public.expense_templates FOR UPDATE TO authenticated
USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id))
WITH CHECK (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "templates admin delete" ON public.expense_templates;
CREATE POLICY "templates admin delete" ON public.expense_templates FOR DELETE TO authenticated
USING (tenant_id = public.current_tenant_id() AND public.can_manage_accounting(tenant_id));

DROP POLICY IF EXISTS "Wallet readable by tenant staff or super admin" ON public.tenant_wallets;
CREATE POLICY "Wallet readable by tenant staff or super admin" ON public.tenant_wallets FOR SELECT TO authenticated
USING (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id)));

DROP POLICY IF EXISTS "Ledger readable by tenant staff or super admin" ON public.wallet_ledger;
CREATE POLICY "Ledger readable by tenant staff or super admin" ON public.wallet_ledger FOR SELECT TO authenticated
USING (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id)));

DROP POLICY IF EXISTS "Top-ups visible to own tenant or super admin" ON public.wallet_topups;
CREATE POLICY "Top-ups visible to own tenant or super admin" ON public.wallet_topups FOR SELECT TO authenticated
USING (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.can_view_accounting(tenant_id)));

DROP POLICY IF EXISTS "expense-receipts tenant read" ON storage.objects;
CREATE POLICY "expense-receipts tenant read" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'expense-receipts'
  AND ((storage.foldername(name))[1])::uuid = public.current_tenant_id()
  AND public.can_view_accounting(((storage.foldername(name))[1])::uuid)
);

DROP POLICY IF EXISTS "expense-receipts tenant insert" ON storage.objects;
CREATE POLICY "expense-receipts tenant insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'expense-receipts'
  AND ((storage.foldername(name))[1])::uuid = public.current_tenant_id()
  AND public.can_manage_accounting(((storage.foldername(name))[1])::uuid)
);

DROP POLICY IF EXISTS "expense-receipts tenant delete" ON storage.objects;
CREATE POLICY "expense-receipts tenant delete" ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'expense-receipts'
  AND ((storage.foldername(name))[1])::uuid = public.current_tenant_id()
  AND public.can_manage_accounting(((storage.foldername(name))[1])::uuid)
);

CREATE OR REPLACE FUNCTION public.today_revenue()
RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_view_accounting() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN (
    SELECT coalesce(sum(total),0)::integer FROM public.sales
    WHERE tenant_id = public.current_tenant_id() AND status = 'completed'
      AND created_at::date = (now() at time zone 'UTC')::date
  );
END $$;

CREATE OR REPLACE FUNCTION public.analytics_customer_ltv()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
declare
  t uuid := public.current_tenant_id();
  result jsonb;
begin
  if t is null then raise exception 'no_tenant'; end if;
  if not public.can_view_accounting(t) then raise exception 'not_authorized'; end if;
  with ltv as (
    select s.customer_id, c.full_name, sum(s.total)::int as total_spend, count(*)::int as orders
      from public.sales s join public.customers c on c.id = s.customer_id
     where s.tenant_id = t and s.status = 'completed' and s.customer_id is not null
     group by s.customer_id, c.full_name
  ),
  stats as (
    select coalesce(avg(total_spend),0)::int as avg_ltv,
           coalesce(percentile_cont(0.5) within group (order by total_spend),0)::int as median_ltv,
           count(*)::int as customer_count, coalesce(sum(total_spend),0)::int as total_revenue
      from ltv
  ),
  top as (
    select jsonb_agg(jsonb_build_object(
      'customer_id', customer_id, 'name', full_name, 'total_spend', total_spend, 'orders', orders
    ) order by total_spend desc) as rows
    from (select * from ltv order by total_spend desc limit 10) x
  )
  select jsonb_build_object(
    'avg_ltv', stats.avg_ltv, 'median_ltv', stats.median_ltv,
    'customer_count', stats.customer_count, 'total_revenue', stats.total_revenue,
    'top', coalesce(top.rows, '[]'::jsonb)
  ) into result from stats, top;
  return result;
end $$;

CREATE OR REPLACE FUNCTION public.create_expense_from_template(
  _template_id uuid, _amount integer DEFAULT NULL, _paid_at date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t public.expense_templates%ROWTYPE;
  new_id uuid;
BEGIN
  IF public.current_tenant_id() IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT public.can_manage_accounting() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT * INTO t FROM public.expense_templates
   WHERE id = _template_id AND tenant_id = public.current_tenant_id();
  IF NOT FOUND THEN RAISE EXCEPTION 'template_not_found'; END IF;
  INSERT INTO public.expenses(tenant_id, category, amount, payment_method, paid_at, vendor, note, created_by, template_id)
  VALUES (t.tenant_id, t.category, COALESCE(_amount, t.default_amount), t.payment_method,
    COALESCE(_paid_at::timestamptz, now()), t.vendor, t.note, auth.uid(), t.id)
  RETURNING id INTO new_id;
  IF t.recurrence <> 'none' THEN
    UPDATE public.expense_templates
       SET last_run_at = current_date, next_run_at = public._advance_template_next_run(t)
     WHERE id = t.id;
  END IF;
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.run_due_expense_templates()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t public.expense_templates%ROWTYPE;
  created_count integer := 0;
  tid uuid := public.current_tenant_id();
BEGIN
  IF tid IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT public.can_manage_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  FOR t IN
    SELECT * FROM public.expense_templates
     WHERE tenant_id = tid AND active = true AND recurrence <> 'none'
       AND next_run_at IS NOT NULL AND next_run_at <= current_date
  LOOP
    INSERT INTO public.expenses(tenant_id, category, amount, payment_method, paid_at, vendor, note, created_by, template_id)
    VALUES (t.tenant_id, t.category, t.default_amount, t.payment_method,
            t.next_run_at::timestamptz, t.vendor, t.note, auth.uid(), t.id);
    UPDATE public.expense_templates
       SET last_run_at = current_date, next_run_at = public._advance_template_next_run(t)
     WHERE id = t.id;
    created_count := created_count + 1;
  END LOOP;
  RETURN created_count;
END $$;

CREATE OR REPLACE FUNCTION public.monthly_pnl(_year int, _month int)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
declare
  t uuid := public.current_tenant_id();
  start_ts timestamptz;
  end_ts timestamptz;
  result jsonb;
begin
  if t is null then raise exception 'no_tenant'; end if;
  if not public.can_view_accounting(t) then raise exception 'not_authorized'; end if;
  start_ts := make_timestamptz(_year, _month, 1, 0, 0, 0, 'UTC');
  end_ts := start_ts + interval '1 month';
  with s as (
    select coalesce(sum(total) filter (where payment_method = 'cash'), 0)::int as cash_revenue,
      coalesce(sum(total) filter (where payment_method = 'card'), 0)::int as card_revenue,
      coalesce(sum(total) filter (where payment_method = 'other'), 0)::int as other_revenue,
      coalesce(sum(total), 0)::int as total_revenue, count(*)::int as sales_count
    from public.sales where tenant_id = t and status = 'completed'
      and created_at >= start_ts and created_at < end_ts
  ),
  si as (
    select coalesce(sum(line_total) filter (where kind = 'product'), 0)::int as product_revenue,
      coalesce(sum(line_total) filter (where kind = 'membership'), 0)::int as membership_revenue,
      count(*) filter (where kind = 'membership')::int as memberships_sold
    from public.sale_items where tenant_id = t and sale_id in (
      select id from public.sales where tenant_id = t and status = 'completed'
        and created_at >= start_ts and created_at < end_ts
    )
  ),
  e as (
    select category::text as category, coalesce(sum(amount),0)::int as amount
    from public.expenses where tenant_id = t and paid_at >= start_ts and paid_at < end_ts group by category
  ),
  et as (
    select coalesce(sum(amount),0)::int as total_expenses
    from public.expenses where tenant_id = t and paid_at >= start_ts and paid_at < end_ts
  )
  select jsonb_build_object(
    'year', _year, 'month', _month,
    'revenue', jsonb_build_object(
      'cash', s.cash_revenue, 'card', s.card_revenue, 'other', s.other_revenue,
      'total', s.total_revenue, 'sales_count', s.sales_count,
      'product', si.product_revenue, 'membership', si.membership_revenue,
      'memberships_sold', si.memberships_sold
    ),
    'expenses_by_category', coalesce((select jsonb_object_agg(category, amount) from e), '{}'::jsonb),
    'total_expenses', et.total_expenses, 'net_profit', s.total_revenue - et.total_expenses
  ) into result from s, si, et;
  return result;
end $$;