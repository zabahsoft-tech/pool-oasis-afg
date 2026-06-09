
-- 1) Plan tier enum + tenant columns
do $$ begin
  create type public.plan_tier as enum ('free','pro','enterprise');
exception when duplicate_object then null; end $$;

alter table public.tenants
  add column if not exists plan_tier public.plan_tier not null default 'free',
  add column if not exists customer_cap integer,
  add column if not exists staff_cap integer,
  add column if not exists monthly_fee integer not null default 0,
  add column if not exists billing_notes text;

-- Seed defaults for existing rows where null
update public.tenants
   set customer_cap = coalesce(customer_cap, case plan_tier when 'free' then 100 when 'pro' then 1000 else null end),
       staff_cap    = coalesce(staff_cap,    case plan_tier when 'free' then 3   when 'pro' then 15   else null end);

-- 2) Enforce customer cap
create or replace function public.enforce_customer_cap()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare cap integer; used integer;
begin
  select customer_cap into cap from public.tenants where id = new.tenant_id;
  if cap is null then return new; end if;
  select count(*) into used from public.customers where tenant_id = new.tenant_id;
  if used >= cap then raise exception 'customer_cap_reached'; end if;
  return new;
end $fn$;

drop trigger if exists trg_enforce_customer_cap on public.customers;
create trigger trg_enforce_customer_cap
  before insert on public.customers
  for each row execute function public.enforce_customer_cap();

-- 3) Enforce staff cap
create or replace function public.enforce_staff_cap()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare cap integer; used integer;
begin
  if new.tenant_id is null then return new; end if;
  if new.role not in ('tenant_admin','receptionist','shopkeeper') then return new; end if;
  select staff_cap into cap from public.tenants where id = new.tenant_id;
  if cap is null then return new; end if;
  select count(distinct user_id) into used from public.user_roles
   where tenant_id = new.tenant_id and role in ('tenant_admin','receptionist','shopkeeper');
  if used >= cap then raise exception 'staff_cap_reached'; end if;
  return new;
end $fn$;

drop trigger if exists trg_enforce_staff_cap on public.user_roles;
create trigger trg_enforce_staff_cap
  before insert on public.user_roles
  for each row execute function public.enforce_staff_cap();

-- 4) Usage RPC for super admin
create or replace function public.tenant_usage(_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare result jsonb;
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  select jsonb_build_object(
    'customers', (select count(*)::int from public.customers where tenant_id = _tenant_id),
    'customer_cap', (select customer_cap from public.tenants where id = _tenant_id),
    'staff', (select count(distinct user_id)::int from public.user_roles
              where tenant_id = _tenant_id
                and role in ('tenant_admin','receptionist','shopkeeper')),
    'staff_cap', (select staff_cap from public.tenants where id = _tenant_id),
    'memberships_active', (select count(*)::int from public.memberships
                            where tenant_id = _tenant_id and status = 'active'),
    'revenue_30d', (select coalesce(sum(total),0)::int from public.sales
                     where tenant_id = _tenant_id and status = 'completed'
                       and created_at >= now() - interval '30 days'),
    'visits_30d', (select count(*)::int from public.visits
                    where tenant_id = _tenant_id and entry_time >= now() - interval '30 days'),
    'open_shifts', (select count(*)::int from public.cashbox_sessions
                     where tenant_id = _tenant_id and status = 'open')
  ) into result;
  return result;
end $fn$;

revoke all on function public.tenant_usage(uuid) from public, anon;
grant execute on function public.tenant_usage(uuid) to authenticated;

-- 5) Impersonation RPCs (session-local GUC)
create or replace function public.set_impersonation(_tenant_id uuid)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  if not exists (select 1 from public.tenants where id = _tenant_id) then
    raise exception 'tenant_not_found';
  end if;
  perform set_config('app.impersonate_tenant', _tenant_id::text, false);
end $fn$;

create or replace function public.clear_impersonation()
returns void language plpgsql security definer set search_path = public as $fn$
begin
  perform set_config('app.impersonate_tenant', '', false);
end $fn$;

revoke all on function public.set_impersonation(uuid) from public, anon;
revoke all on function public.clear_impersonation() from public, anon;
grant execute on function public.set_impersonation(uuid) to authenticated;
grant execute on function public.clear_impersonation() to authenticated;

-- 6) Rewrite current_tenant_id() to honor impersonation
create or replace function public.current_tenant_id()
returns uuid language plpgsql stable security definer set search_path = public as $fn$
declare imp text; tid uuid;
begin
  begin
    imp := current_setting('app.impersonate_tenant', true);
  exception when others then imp := null; end;
  if imp is not null and imp <> '' and public.is_super_admin() then
    return imp::uuid;
  end if;
  select tenant_id into tid from public.user_roles
   where user_id = auth.uid() and tenant_id is not null
   order by created_at asc limit 1;
  return tid;
end $fn$;

-- 7) Safe delete tenant
create or replace function public.delete_tenant_if_empty(_tenant_id uuid)
returns void language plpgsql security definer set search_path = public as $fn$
declare n integer;
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  select count(*) into n from public.customers where tenant_id = _tenant_id;
  if n > 0 then raise exception 'tenant_has_customers'; end if;
  select count(*) into n from public.sales where tenant_id = _tenant_id;
  if n > 0 then raise exception 'tenant_has_sales'; end if;
  delete from public.user_roles where tenant_id = _tenant_id;
  delete from public.tenants where id = _tenant_id;
end $fn$;

revoke all on function public.delete_tenant_if_empty(uuid) from public, anon;
grant execute on function public.delete_tenant_if_empty(uuid) to authenticated;
