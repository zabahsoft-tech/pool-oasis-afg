
-- 1. Expenses
create type public.expense_category as enum ('salary','utilities','supplies','maintenance','rent','marketing','other');
create type public.expense_payment_method as enum ('cash','card','bank','other');

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  category public.expense_category not null default 'other',
  amount integer not null check (amount >= 0),
  paid_at timestamptz not null default now(),
  payment_method public.expense_payment_method not null default 'cash',
  vendor text,
  note text,
  cashbox_session_id uuid references public.cashbox_sessions(id) on delete set null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.expenses to authenticated;
grant all on public.expenses to service_role;
alter table public.expenses enable row level security;

create policy "expenses tenant read"
  on public.expenses for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());

create policy "expenses admin/shopkeeper insert"
  on public.expenses for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('shopkeeper'))
  );

create policy "expenses admin/shopkeeper update"
  on public.expenses for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('shopkeeper'))
  );

create policy "expenses admin delete"
  on public.expenses for delete to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_tenant_role('tenant_admin')
  );

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

create trigger expenses_audit
  after insert or update or delete on public.expenses
  for each row execute function public.write_audit();

-- 2. System notifications
create type public.system_notification_kind as enum ('low_stock','membership_expiring','shift_variance','daily_summary');
create type public.system_notification_audience as enum ('tenant_admin','shopkeeper','receptionist','staff','customer','user');

create table public.system_notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  audience public.system_notification_audience not null default 'staff',
  kind public.system_notification_kind not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, update on public.system_notifications to authenticated;
grant all on public.system_notifications to service_role;
alter table public.system_notifications enable row level security;

create policy "notif tenant read"
  on public.system_notifications for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      user_id = auth.uid()
      or (audience = 'user' and user_id = auth.uid())
      or (audience = 'tenant_admin' and public.has_tenant_role('tenant_admin'))
      or (audience = 'shopkeeper' and public.has_tenant_role('shopkeeper'))
      or (audience = 'receptionist' and public.has_tenant_role('receptionist'))
      or (audience = 'staff' and (
            public.has_tenant_role('tenant_admin')
            or public.has_tenant_role('shopkeeper')
            or public.has_tenant_role('receptionist')))
      or (audience = 'customer' and public.has_tenant_role('customer'))
    )
  );

create policy "notif self mark read"
  on public.system_notifications for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (user_id is null or user_id = auth.uid())
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (user_id is null or user_id = auth.uid())
  );

create index system_notifications_tenant_idx on public.system_notifications(tenant_id, created_at desc);

-- 3. Low-stock trigger
create or replace function public.notify_low_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare threshold integer;
begin
  threshold := coalesce(new.low_stock_threshold, 0);
  if new.stock_qty is not null
     and threshold > 0
     and new.stock_qty <= threshold
     and (old.stock_qty is null or old.stock_qty > threshold)
  then
    insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
    values (
      new.tenant_id, 'tenant_admin', 'low_stock',
      'Low stock: ' || new.name,
      'Only ' || new.stock_qty || ' left in stock.',
      '/app/products'
    );
    insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
    values (
      new.tenant_id, 'shopkeeper', 'low_stock',
      'Low stock: ' || new.name,
      'Only ' || new.stock_qty || ' left in stock.',
      '/app/products'
    );
  end if;
  return new;
end; $$;

drop trigger if exists products_low_stock_notify on public.products;
create trigger products_low_stock_notify
  after update of stock_qty on public.products
  for each row execute function public.notify_low_stock();

-- 4. Cashbox variance trigger
create or replace function public.notify_shift_variance()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'closed' and (old.status is distinct from 'closed')
     and new.variance is not null and abs(new.variance) > 100
  then
    insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
    values (
      new.tenant_id, 'tenant_admin', 'shift_variance',
      'Cash variance on closed shift',
      'Variance of ' || new.variance || ' detected when closing a shift.',
      '/app/reports'
    );
  end if;
  return new;
end; $$;

drop trigger if exists cashbox_variance_notify on public.cashbox_sessions;
create trigger cashbox_variance_notify
  after update on public.cashbox_sessions
  for each row execute function public.notify_shift_variance();

-- 5. Update close_shift to deduct cash expenses
create or replace function public.close_shift(_session_id uuid, _closing_amount integer)
returns public.cashbox_sessions
language plpgsql security definer set search_path = public as $$
declare
  row public.cashbox_sessions;
  cash_sales integer;
  cash_expenses integer;
  expected integer;
begin
  select * into row from public.cashbox_sessions where id = _session_id for update;
  if not found then raise exception 'session_not_found'; end if;
  if row.status <> 'open' then raise exception 'session_not_open'; end if;
  if row.operator_id <> auth.uid() and not public.has_tenant_role('tenant_admin') then
    raise exception 'not_authorized';
  end if;

  select coalesce(sum(total),0) into cash_sales
    from public.sales
   where cashbox_session_id = _session_id
     and status = 'completed'
     and payment_method = 'cash';

  select coalesce(sum(amount),0) into cash_expenses
    from public.expenses
   where cashbox_session_id = _session_id
     and payment_method = 'cash';

  expected := row.opening_float + cash_sales - cash_expenses;

  update public.cashbox_sessions
     set status = 'closed',
         closed_at = now(),
         closing_amount = coalesce(_closing_amount,0),
         expected_cash = expected,
         variance = coalesce(_closing_amount,0) - expected
   where id = _session_id
   returning * into row;
  return row;
end; $$;

-- 6. Monthly P&L
create or replace function public.monthly_pnl(_year int, _month int)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  t uuid := public.current_tenant_id();
  start_ts timestamptz;
  end_ts timestamptz;
  result jsonb;
begin
  if t is null then raise exception 'no_tenant'; end if;
  start_ts := make_timestamptz(_year, _month, 1, 0, 0, 0, 'UTC');
  end_ts := start_ts + interval '1 month';

  with s as (
    select
      coalesce(sum(total) filter (where payment_method = 'cash'), 0)::int as cash_revenue,
      coalesce(sum(total) filter (where payment_method = 'card'), 0)::int as card_revenue,
      coalesce(sum(total) filter (where payment_method = 'other'), 0)::int as other_revenue,
      coalesce(sum(total), 0)::int as total_revenue,
      count(*)::int as sales_count
    from public.sales
    where tenant_id = t and status = 'completed'
      and created_at >= start_ts and created_at < end_ts
  ),
  si as (
    select
      coalesce(sum(line_total) filter (where kind = 'product'), 0)::int as product_revenue,
      coalesce(sum(line_total) filter (where kind = 'membership'), 0)::int as membership_revenue,
      count(*) filter (where kind = 'membership')::int as memberships_sold
    from public.sale_items
    where tenant_id = t
      and sale_id in (
        select id from public.sales
        where tenant_id = t and status = 'completed'
          and created_at >= start_ts and created_at < end_ts
      )
  ),
  e as (
    select category::text as category, coalesce(sum(amount),0)::int as amount
    from public.expenses
    where tenant_id = t and paid_at >= start_ts and paid_at < end_ts
    group by category
  ),
  et as (
    select coalesce(sum(amount),0)::int as total_expenses
    from public.expenses
    where tenant_id = t and paid_at >= start_ts and paid_at < end_ts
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
    'total_expenses', et.total_expenses,
    'net_profit', s.total_revenue - et.total_expenses
  ) into result
  from s, si, et;

  return result;
end; $$;

-- 7. Expiring memberships scan
create or replace function public.scan_expiring_memberships()
returns integer
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant_id();
  inserted_count integer := 0;
  m record;
begin
  if t is null then raise exception 'no_tenant'; end if;

  for m in
    select mem.id, mem.customer_id, c.full_name, mem.expires_at,
           mem.entries_total, mem.entries_used
      from public.memberships mem
      join public.customers c on c.id = mem.customer_id
     where mem.tenant_id = t and mem.status = 'active'
       and (
         (mem.expires_at is not null and mem.expires_at <= now() + interval '3 days')
         or (mem.entries_total is not null and (mem.entries_total - mem.entries_used) <= 2)
       )
  loop
    if not exists (
      select 1 from public.system_notifications
       where tenant_id = t and kind = 'membership_expiring'
         and link = '/app/customers/' || m.customer_id
         and created_at > now() - interval '1 day'
    ) then
      insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
      values (
        t, 'tenant_admin', 'membership_expiring',
        'Membership expiring soon',
        m.full_name ||
          case when m.expires_at is not null then ' expires on ' || to_char(m.expires_at, 'YYYY-MM-DD') else '' end ||
          case when m.entries_total is not null then ' (' || (m.entries_total - m.entries_used) || ' entries left)' else '' end,
        '/app/customers/' || m.customer_id
      );
      inserted_count := inserted_count + 1;
    end if;
  end loop;

  return inserted_count;
end; $$;
