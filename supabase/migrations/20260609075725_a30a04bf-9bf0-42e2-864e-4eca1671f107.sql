-- =========================================================
-- Phase 3: POS, Inventory & Daily Cashbox
-- =========================================================

-- Enums
create type public.product_category as enum ('drink','food','gear','service','other');
create type public.payment_method as enum ('cash','card','other');
create type public.sale_status as enum ('completed','voided');
create type public.sale_item_kind as enum ('product','membership');
create type public.cashbox_status as enum ('open','closed');

-- ============== products ==============
create table public.products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  sku text,
  category public.product_category not null default 'other',
  price integer not null default 0,
  cost integer,
  stock_qty integer,
  low_stock_threshold integer,
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_tenant_active_idx on public.products(tenant_id, active);

grant select, insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;

alter table public.products enable row level security;

create policy "products: tenant read"
  on public.products for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "products: tenant_admin insert"
  on public.products for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));
create policy "products: tenant_admin update"
  on public.products for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'))
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));
create policy "products: tenant_admin delete"
  on public.products for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ============== cashbox_sessions ==============
create table public.cashbox_sessions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  operator_id uuid not null references auth.users(id) on delete restrict,
  opened_at timestamptz not null default now(),
  opening_float integer not null default 0,
  closed_at timestamptz,
  closing_amount integer,
  expected_cash integer,
  variance integer,
  status public.cashbox_status not null default 'open',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cashbox_tenant_status_idx on public.cashbox_sessions(tenant_id, status);
create unique index cashbox_one_open_per_operator
  on public.cashbox_sessions(operator_id) where status = 'open';

grant select, insert, update, delete on public.cashbox_sessions to authenticated;
grant all on public.cashbox_sessions to service_role;

alter table public.cashbox_sessions enable row level security;

create policy "cashbox: own or admin read"
  on public.cashbox_sessions for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (operator_id = auth.uid() or public.has_tenant_role('tenant_admin'))
    or public.is_super_admin()
  );
create policy "cashbox: staff insert own"
  on public.cashbox_sessions for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and operator_id = auth.uid()
    and (
      public.has_tenant_role('tenant_admin')
      or public.has_tenant_role('receptionist')
      or public.has_tenant_role('shopkeeper')
    )
  );
create policy "cashbox: own or admin update"
  on public.cashbox_sessions for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (operator_id = auth.uid() or public.has_tenant_role('tenant_admin'))
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (operator_id = auth.uid() or public.has_tenant_role('tenant_admin'))
  );

create trigger cashbox_set_updated_at
  before update on public.cashbox_sessions
  for each row execute function public.set_updated_at();

-- ============== sales ==============
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  cashbox_session_id uuid references public.cashbox_sessions(id) on delete set null,
  operator_id uuid not null references auth.users(id) on delete restrict,
  subtotal integer not null default 0,
  discount integer not null default 0,
  total integer not null default 0,
  payment_method public.payment_method not null default 'cash',
  status public.sale_status not null default 'completed',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sales_tenant_created_idx on public.sales(tenant_id, created_at desc);
create index sales_session_idx on public.sales(cashbox_session_id);

grant select, insert, update, delete on public.sales to authenticated;
grant all on public.sales to service_role;

alter table public.sales enable row level security;

create policy "sales: tenant read"
  on public.sales for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "sales: staff insert"
  on public.sales for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and operator_id = auth.uid()
    and (
      public.has_tenant_role('tenant_admin')
      or public.has_tenant_role('receptionist')
      or public.has_tenant_role('shopkeeper')
    )
  );
create policy "sales: void by owner or admin"
  on public.sales for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (operator_id = auth.uid() or public.has_tenant_role('tenant_admin'))
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (operator_id = auth.uid() or public.has_tenant_role('tenant_admin'))
  );

create trigger sales_set_updated_at
  before update on public.sales
  for each row execute function public.set_updated_at();

-- ============== sale_items ==============
create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  kind public.sale_item_kind not null,
  product_id uuid references public.products(id) on delete set null,
  package_id uuid references public.packages(id) on delete set null,
  membership_id uuid references public.memberships(id) on delete set null,
  qty integer not null default 1,
  unit_price integer not null default 0,
  line_total integer not null default 0,
  created_at timestamptz not null default now()
);
create index sale_items_sale_idx on public.sale_items(sale_id);

grant select, insert, update, delete on public.sale_items to authenticated;
grant all on public.sale_items to service_role;

alter table public.sale_items enable row level security;

create policy "sale_items: tenant read"
  on public.sale_items for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "sale_items: staff insert"
  on public.sale_items for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and (
      public.has_tenant_role('tenant_admin')
      or public.has_tenant_role('receptionist')
      or public.has_tenant_role('shopkeeper')
    )
  );
create policy "sale_items: admin update"
  on public.sale_items for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'))
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

-- ============== triggers ==============

-- Guard: sale must reference an open shift owned by the operator (when set)
create or replace function public.validate_sale_shift()
returns trigger language plpgsql security definer set search_path = public as $$
declare s public.cashbox_sessions%rowtype;
begin
  if new.cashbox_session_id is null then return new; end if;
  select * into s from public.cashbox_sessions where id = new.cashbox_session_id;
  if not found then raise exception 'cashbox_session_not_found'; end if;
  if s.tenant_id <> new.tenant_id then raise exception 'cashbox_tenant_mismatch'; end if;
  if s.status <> 'open' then raise exception 'cashbox_session_closed'; end if;
  if s.operator_id <> new.operator_id then raise exception 'cashbox_operator_mismatch'; end if;
  return new;
end; $$;
create trigger sales_validate_shift
  before insert on public.sales
  for each row execute function public.validate_sale_shift();

-- Apply line side-effects: decrement stock or create membership
create or replace function public.apply_sale_item()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s public.sales%rowtype;
  p public.packages%rowtype;
  new_membership_id uuid;
begin
  select * into s from public.sales where id = new.sale_id;

  if new.kind = 'product' and new.product_id is not null then
    update public.products
       set stock_qty = case when stock_qty is null then null else stock_qty - new.qty end
     where id = new.product_id and tenant_id = new.tenant_id;
  elsif new.kind = 'membership' and new.package_id is not null then
    if s.customer_id is null then raise exception 'membership_requires_customer'; end if;
    select * into p from public.packages where id = new.package_id and tenant_id = new.tenant_id;
    if not found then raise exception 'package_not_found'; end if;
    insert into public.memberships(
      tenant_id, customer_id, package_id, starts_at,
      expires_at, entries_total, entries_used,
      price_paid, discount_percent_snapshot, status, sold_by
    ) values (
      new.tenant_id, s.customer_id, p.id, now(),
      case when p.duration_days is not null then now() + (p.duration_days || ' days')::interval else null end,
      p.entries_included, 0,
      new.line_total, p.discount_percent, 'active', s.operator_id
    ) returning id into new_membership_id;
    new.membership_id := new_membership_id;
  end if;
  return new;
end; $$;
create trigger sale_items_apply
  before insert on public.sale_items
  for each row execute function public.apply_sale_item();

-- Void handling: restock products and cancel created memberships
create or replace function public.handle_sale_void()
returns trigger language plpgsql security definer set search_path = public as $$
declare it public.sale_items%rowtype;
begin
  if old.status = 'voided' or new.status <> 'voided' then return new; end if;
  for it in select * from public.sale_items where sale_id = new.id loop
    if it.kind = 'product' and it.product_id is not null then
      update public.products
         set stock_qty = case when stock_qty is null then null else stock_qty + it.qty end
       where id = it.product_id;
    elsif it.kind = 'membership' and it.membership_id is not null then
      update public.memberships set status = 'cancelled' where id = it.membership_id;
    end if;
  end loop;
  return new;
end; $$;
create trigger sales_handle_void
  after update of status on public.sales
  for each row execute function public.handle_sale_void();

-- ============== RPC helpers ==============

create or replace function public.open_shift(_opening_float integer)
returns public.cashbox_sessions
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant_id();
  row public.cashbox_sessions;
begin
  if t is null then raise exception 'no_tenant'; end if;
  if exists(select 1 from public.cashbox_sessions where operator_id = auth.uid() and status = 'open') then
    raise exception 'shift_already_open';
  end if;
  insert into public.cashbox_sessions(tenant_id, operator_id, opening_float)
  values (t, auth.uid(), coalesce(_opening_float,0))
  returning * into row;
  return row;
end; $$;
grant execute on function public.open_shift(integer) to authenticated;

create or replace function public.close_shift(_session_id uuid, _closing_amount integer)
returns public.cashbox_sessions
language plpgsql security definer set search_path = public as $$
declare
  row public.cashbox_sessions;
  cash_sales integer;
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

  expected := row.opening_float + cash_sales;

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
grant execute on function public.close_shift(uuid, integer) to authenticated;

create or replace function public.today_revenue()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(total),0)::integer
    from public.sales
   where tenant_id = public.current_tenant_id()
     and status = 'completed'
     and created_at::date = (now() at time zone 'UTC')::date;
$$;
grant execute on function public.today_revenue() to authenticated;