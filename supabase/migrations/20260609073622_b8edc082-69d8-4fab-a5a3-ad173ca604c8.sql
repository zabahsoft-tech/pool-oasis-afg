
-- =========================================================
-- Phase 2: Packages, Memberships, Discount badges
-- =========================================================

-- Enums
create type public.package_type as enum ('single', 'multi_entry', 'time_based');
create type public.membership_status as enum ('active', 'expired', 'exhausted', 'cancelled');

-- ---------------- packages ----------------
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  type public.package_type not null,
  entries_included integer,
  duration_days integer,
  price integer not null default 0,
  discount_percent integer not null default 0,
  color text not null default '#3b82f6',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.packages to authenticated;
grant all on public.packages to service_role;

alter table public.packages enable row level security;

create policy "packages: tenant read"
  on public.packages for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());

create policy "packages: tenant_admin insert"
  on public.packages for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create policy "packages: tenant_admin update"
  on public.packages for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'))
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create policy "packages: tenant_admin delete"
  on public.packages for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create trigger packages_set_updated_at
  before update on public.packages
  for each row execute function public.set_updated_at();

-- ---------------- memberships ----------------
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  package_id uuid not null references public.packages(id) on delete restrict,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  entries_total integer,
  entries_used integer not null default 0,
  price_paid integer not null default 0,
  discount_percent_snapshot integer not null default 0,
  status public.membership_status not null default 'active',
  sold_by uuid references auth.users(id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index memberships_customer_idx on public.memberships(customer_id);
create index memberships_tenant_status_idx on public.memberships(tenant_id, status);

grant select, insert, update, delete on public.memberships to authenticated;
grant all on public.memberships to service_role;

alter table public.memberships enable row level security;

create policy "memberships: tenant read"
  on public.memberships for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());

create policy "memberships: staff insert"
  on public.memberships for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  );

create policy "memberships: staff update"
  on public.memberships for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  );

create policy "memberships: tenant_admin delete"
  on public.memberships for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create trigger memberships_set_updated_at
  before update on public.memberships
  for each row execute function public.set_updated_at();

-- ---------------- visits.membership_id ----------------
alter table public.visits add column membership_id uuid references public.memberships(id) on delete set null;

-- ---------------- consume entry on visit ----------------
create or replace function public.consume_membership_entry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.memberships%rowtype;
begin
  if new.membership_id is null then return new; end if;

  select * into m from public.memberships where id = new.membership_id for update;
  if not found then return new; end if;

  if m.status <> 'active' then
    raise exception 'membership_not_active';
  end if;

  update public.memberships
     set entries_used = entries_used + 1,
         status = case
           when entries_total is not null and entries_used + 1 >= entries_total then 'exhausted'::public.membership_status
           else status
         end
   where id = m.id;

  return new;
end; $$;

create trigger visits_consume_membership
  after insert on public.visits
  for each row execute function public.consume_membership_entry();

-- ---------------- active membership helper ----------------
create or replace function public.active_membership_for(_customer_id uuid)
returns public.memberships
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result public.memberships;
begin
  -- Lazy expire: flip stale active memberships to 'expired' (read-only callers will just see updated rows next read).
  -- We use a separate non-stable wrapper for the update; here we only select to keep this function STABLE-friendly.
  select * into result
    from public.memberships
   where customer_id = _customer_id
     and status = 'active'
     and (expires_at is null or expires_at > now())
     and (entries_total is null or entries_used < entries_total)
   order by
     case when expires_at is null then 1 else 0 end,
     expires_at asc nulls last,
     (coalesce(entries_total,0) - entries_used) asc
   limit 1;

  return result;
end; $$;

grant execute on function public.active_membership_for(uuid) to authenticated;

-- Periodic expiry helper (callable by app on demand)
create or replace function public.expire_stale_memberships()
returns void
language sql
security definer
set search_path = public
as $$
  update public.memberships
     set status = 'expired'
   where status = 'active'
     and expires_at is not null
     and expires_at <= now();
$$;

grant execute on function public.expire_stale_memberships() to authenticated;
