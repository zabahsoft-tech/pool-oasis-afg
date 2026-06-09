-- =========================================================
-- Phase 4: Customer portal, announcements & audit log
-- =========================================================

-- ---- 1. customers.user_id ----
alter table public.customers add column user_id uuid unique references auth.users(id) on delete set null;
create index customers_user_id_idx on public.customers(user_id);

-- ---- 2. tenants.slug ----
alter table public.tenants add column slug text unique;
update public.tenants
   set slug = lower(regexp_replace(coalesce(name,'pool-' || substr(id::text,1,8)), '[^a-z0-9]+','-','gi'))
 where slug is null;
-- ensure uniqueness for collisions
update public.tenants t set slug = t.slug || '-' || substr(t.id::text,1,4)
 where exists (select 1 from public.tenants x where x.slug = t.slug and x.id <> t.id);

-- ---- 3. helper: is_my_customer ----
create or replace function public.is_my_customer(_customer_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.customers where id = _customer_id and user_id = auth.uid());
$$;
grant execute on function public.is_my_customer(uuid) to authenticated;

-- ---- 4. extend RLS to let customers see their own data ----
create policy "customers: self read"
  on public.customers for select to authenticated
  using (user_id = auth.uid());

create policy "memberships: self read"
  on public.memberships for select to authenticated
  using (public.is_my_customer(customer_id));

create policy "visits: self read"
  on public.visits for select to authenticated
  using (customer_id is not null and public.is_my_customer(customer_id));

create policy "sales: self read"
  on public.sales for select to authenticated
  using (customer_id is not null and public.is_my_customer(customer_id));

create policy "sale_items: self read"
  on public.sale_items for select to authenticated
  using (exists (
    select 1 from public.sales s
     where s.id = sale_items.sale_id
       and s.customer_id is not null
       and public.is_my_customer(s.customer_id)
  ));

-- ---- 5. announcements ----
create type public.announcement_audience as enum ('staff','customers','all');

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null,
  body text,
  audience public.announcement_audience not null default 'all',
  pinned boolean not null default false,
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  author_id uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_tenant_pub_idx on public.announcements(tenant_id, published_at desc);

grant select, insert, update, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;

alter table public.announcements enable row level security;

create policy "ann: tenant read by audience"
  on public.announcements for select to authenticated
  using (
    (tenant_id = public.current_tenant_id() and audience in ('staff','all'))
    or (audience in ('customers','all') and exists (
        select 1 from public.customers c
         where c.tenant_id = announcements.tenant_id
           and c.user_id = auth.uid()
    ))
    or public.is_super_admin()
  );

create policy "ann: admin insert"
  on public.announcements for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));
create policy "ann: admin update"
  on public.announcements for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'))
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));
create policy "ann: admin delete"
  on public.announcements for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create trigger announcements_set_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

-- ---- 6. announcement_reads ----
create table public.announcement_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, announcement_id)
);
grant select, insert, delete on public.announcement_reads to authenticated;
grant all on public.announcement_reads to service_role;

alter table public.announcement_reads enable row level security;

create policy "ann_reads: own select"
  on public.announcement_reads for select to authenticated
  using (user_id = auth.uid());
create policy "ann_reads: own insert"
  on public.announcement_reads for insert to authenticated
  with check (user_id = auth.uid());
create policy "ann_reads: own delete"
  on public.announcement_reads for delete to authenticated
  using (user_id = auth.uid());

-- ---- 7. customer self-signup RPC ----
create or replace function public.customer_signup(_tenant_slug text, _full_name text, _phone text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  t_id uuid;
  c_id uuid;
  new_code text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into t_id from public.tenants where slug = _tenant_slug and status = 'active';
  if t_id is null then raise exception 'tenant_not_found_or_inactive'; end if;

  -- existing customer linked already?
  select id into c_id from public.customers where user_id = auth.uid() and tenant_id = t_id;
  if c_id is not null then
    insert into public.user_roles(user_id, tenant_id, role)
    values (auth.uid(), t_id, 'customer') on conflict do nothing;
    return c_id;
  end if;

  new_code := 'C-' || lpad((floor(random()*9000+1000))::text, 4, '0');
  insert into public.customers(tenant_id, user_id, full_name, phone, member_code, status)
  values (t_id, auth.uid(), coalesce(nullif(_full_name,''),'Customer'), nullif(_phone,''), new_code, 'active')
  returning id into c_id;

  insert into public.user_roles(user_id, tenant_id, role)
  values (auth.uid(), t_id, 'customer') on conflict do nothing;

  return c_id;
end; $$;
grant execute on function public.customer_signup(text, text, text) to authenticated;

-- ---- 8. audit helper + triggers ----
create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  tid uuid;
  rid uuid;
  diff jsonb;
  act text;
begin
  if (TG_OP = 'INSERT') then
    act := 'insert';
    tid := (to_jsonb(new) ->> 'tenant_id')::uuid;
    rid := (to_jsonb(new) ->> 'id')::uuid;
    diff := to_jsonb(new);
  elsif (TG_OP = 'UPDATE') then
    act := 'update';
    tid := (to_jsonb(new) ->> 'tenant_id')::uuid;
    rid := (to_jsonb(new) ->> 'id')::uuid;
    diff := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  else
    act := 'delete';
    tid := (to_jsonb(old) ->> 'tenant_id')::uuid;
    rid := (to_jsonb(old) ->> 'id')::uuid;
    diff := to_jsonb(old);
  end if;

  insert into public.audit_logs(tenant_id, actor_id, action, target_table, target_id, payload)
  values (tid, auth.uid(), act || ':' || TG_TABLE_NAME, TG_TABLE_NAME, rid, diff);

  return coalesce(new, old);
end; $$;

-- Wire triggers (after-row)
create trigger audit_customers_iud
  after insert or update or delete on public.customers
  for each row execute function public.write_audit();

create trigger audit_memberships_iud
  after insert or update or delete on public.memberships
  for each row execute function public.write_audit();

create trigger audit_sales_iud
  after insert or update or delete on public.sales
  for each row execute function public.write_audit();

create trigger audit_products_iud
  after insert or update or delete on public.products
  for each row execute function public.write_audit();

create trigger audit_packages_iud
  after insert or update or delete on public.packages
  for each row execute function public.write_audit();

create trigger audit_cashbox_iud
  after insert or update or delete on public.cashbox_sessions
  for each row execute function public.write_audit();