
-- =====================
-- ENUMS
-- =====================
create type public.app_role as enum ('super_admin','tenant_admin','receptionist','shopkeeper','customer');
create type public.tenant_status as enum ('pending','active','suspended');
create type public.key_status as enum ('available','assigned','maintenance','lost');
create type public.customer_status as enum ('active','inactive');

-- =====================
-- TENANTS
-- =====================
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text,
  phone text,
  email text,
  logo_url text,
  status public.tenant_status not null default 'pending',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.tenants to authenticated;
grant all on public.tenants to service_role;
alter table public.tenants enable row level security;

-- =====================
-- PROFILES
-- =====================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  locale text not null default 'fa-AF',
  tenant_id uuid references public.tenants(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- =====================
-- USER ROLES
-- =====================
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tenant_id uuid references public.tenants(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, tenant_id, role)
);
grant select, insert, update, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

-- =====================
-- HELPER FUNCTIONS
-- =====================
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role);
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'super_admin');
$$;

create or replace function public.current_tenant_id()
returns uuid language sql stable security definer set search_path = public as $$
  select tenant_id from public.user_roles
   where user_id = auth.uid() and tenant_id is not null
   order by created_at asc
   limit 1;
$$;

create or replace function public.has_tenant_role(_role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid()
      and tenant_id = public.current_tenant_id()
      and role = _role
  );
$$;

-- =====================
-- CUSTOMERS
-- =====================
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  member_code text not null,
  full_name text not null,
  father_name text,
  phone text,
  gender text check (gender in ('male','female','other')),
  birth_date date,
  national_id text,
  photo_url text,
  emergency_contact text,
  notes text,
  status public.customer_status not null default 'active',
  auth_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, member_code)
);
create index customers_tenant_idx on public.customers(tenant_id);
create index customers_phone_idx on public.customers(phone);
grant select, insert, update, delete on public.customers to authenticated;
grant all on public.customers to service_role;
alter table public.customers enable row level security;

-- =====================
-- POOL KEYS
-- =====================
create table public.pool_keys (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  key_code text not null,
  status public.key_status not null default 'available',
  notes text,
  created_at timestamptz not null default now(),
  unique (tenant_id, key_code)
);
create index pool_keys_tenant_status_idx on public.pool_keys(tenant_id, status);
grant select, insert, update, delete on public.pool_keys to authenticated;
grant all on public.pool_keys to service_role;
alter table public.pool_keys enable row level security;

-- =====================
-- KEY ASSIGNMENTS
-- =====================
create table public.key_assignments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  key_id uuid not null references public.pool_keys(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  returned_at timestamptz,
  operator_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index key_assign_tenant_idx on public.key_assignments(tenant_id);
create index key_assign_key_open_idx on public.key_assignments(key_id) where returned_at is null;
grant select, insert, update, delete on public.key_assignments to authenticated;
grant all on public.key_assignments to service_role;
alter table public.key_assignments enable row level security;

-- =====================
-- VISITS
-- =====================
create table public.visits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  key_id uuid not null references public.pool_keys(id) on delete restrict,
  entry_time timestamptz not null default now(),
  exit_time timestamptz,
  duration_minutes integer generated always as (
    case when exit_time is not null
      then (extract(epoch from (exit_time - entry_time))/60)::int
      else null end
  ) stored,
  operator_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index visits_tenant_idx on public.visits(tenant_id);
create index visits_open_idx on public.visits(tenant_id) where exit_time is null;
grant select, insert, update, delete on public.visits to authenticated;
grant all on public.visits to service_role;
alter table public.visits enable row level security;

-- =====================
-- AUDIT LOGS
-- =====================
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  module text not null,
  details jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);
create index audit_logs_tenant_idx on public.audit_logs(tenant_id, created_at desc);
grant select, insert on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;

-- =====================
-- RLS POLICIES
-- =====================

-- TENANTS
create policy "tenants_select_own_or_admin" on public.tenants for select to authenticated
  using (id = public.current_tenant_id() or public.is_super_admin() or created_by = auth.uid());
create policy "tenants_insert_signup" on public.tenants for insert to authenticated
  with check (created_by = auth.uid());
create policy "tenants_update_super_admin" on public.tenants for update to authenticated
  using (public.is_super_admin()) with check (true);
create policy "tenants_update_owner" on public.tenants for update to authenticated
  using (id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'))
  with check (id = public.current_tenant_id());

-- PROFILES
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = auth.uid() or tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "profiles_insert_self" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "profiles_update_self" on public.profiles for update to authenticated
  using (id = auth.uid());
create policy "profiles_admin_update_tenant_users" on public.profiles for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

-- USER ROLES
create policy "user_roles_select" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "user_roles_self_initial_admin" on public.user_roles for insert to authenticated
  with check (user_id = auth.uid() and role = 'tenant_admin');
create policy "user_roles_admin_insert" on public.user_roles for insert to authenticated
  with check ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());
create policy "user_roles_admin_update" on public.user_roles for update to authenticated
  using ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());
create policy "user_roles_admin_delete" on public.user_roles for delete to authenticated
  using ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());

-- CUSTOMERS
create policy "customers_select" on public.customers for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "customers_insert" on public.customers for insert to authenticated
  with check (tenant_id = public.current_tenant_id());
create policy "customers_update" on public.customers for update to authenticated
  using (tenant_id = public.current_tenant_id());
create policy "customers_delete" on public.customers for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

-- POOL KEYS
create policy "keys_select" on public.pool_keys for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "keys_insert" on public.pool_keys for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));
create policy "keys_update" on public.pool_keys for update to authenticated
  using (tenant_id = public.current_tenant_id());
create policy "keys_delete" on public.pool_keys for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

-- KEY ASSIGNMENTS
create policy "key_assign_select" on public.key_assignments for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "key_assign_insert" on public.key_assignments for insert to authenticated
  with check (tenant_id = public.current_tenant_id());
create policy "key_assign_update" on public.key_assignments for update to authenticated
  using (tenant_id = public.current_tenant_id());

-- VISITS
create policy "visits_select" on public.visits for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "visits_insert" on public.visits for insert to authenticated
  with check (tenant_id = public.current_tenant_id());
create policy "visits_update" on public.visits for update to authenticated
  using (tenant_id = public.current_tenant_id());

-- AUDIT LOGS
create policy "audit_select" on public.audit_logs for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "audit_insert" on public.audit_logs for insert to authenticated
  with check (tenant_id = public.current_tenant_id() or public.is_super_admin());

-- =====================
-- TRIGGERS
-- =====================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, locale)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'locale', 'fa-AF')
  )
  on conflict (id) do nothing;
  return new;
end; $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.handle_visit_entry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.pool_keys
    set status = 'assigned'
    where id = new.key_id and tenant_id = new.tenant_id;
  insert into public.key_assignments(tenant_id, customer_id, key_id, assigned_at, operator_id)
  values(new.tenant_id, new.customer_id, new.key_id, new.entry_time, new.operator_id);
  return new;
end; $$;

create trigger trg_visit_entry
after insert on public.visits
for each row execute function public.handle_visit_entry();

create or replace function public.handle_visit_exit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.exit_time is not null and (old.exit_time is null or old.exit_time <> new.exit_time) then
    update public.pool_keys set status = 'available' where id = new.key_id;
    update public.key_assignments
      set returned_at = new.exit_time
      where key_id = new.key_id
        and customer_id = new.customer_id
        and returned_at is null;
  end if;
  return new;
end; $$;

create trigger trg_visit_exit
after update on public.visits
for each row execute function public.handle_visit_exit();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger trg_tenants_updated before update on public.tenants
for each row execute function public.set_updated_at();
create trigger trg_customers_updated before update on public.customers
for each row execute function public.set_updated_at();
