
-- 1. Lockers
create type public.locker_status as enum ('available','assigned','maintenance','out_of_order');
create type public.locker_zone as enum ('male','female','family','other');

create table public.lockers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null,
  zone public.locker_zone not null default 'other',
  status public.locker_status not null default 'available',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, code)
);
grant select, insert, update, delete on public.lockers to authenticated;
grant all on public.lockers to service_role;
alter table public.lockers enable row level security;

create policy "lockers tenant read"
  on public.lockers for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());

create policy "lockers admin write"
  on public.lockers for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));
create policy "lockers admin update"
  on public.lockers for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));
create policy "lockers admin delete"
  on public.lockers for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create trigger lockers_set_updated_at before update on public.lockers
  for each row execute function public.set_updated_at();
create trigger lockers_audit
  after insert or update or delete on public.lockers
  for each row execute function public.write_audit();

-- 2. visits.locker_id
alter table public.visits add column locker_id uuid references public.lockers(id);

create or replace function public.handle_visit_locker_entry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.locker_id is not null then
    update public.lockers set status = 'assigned'
      where id = new.locker_id and tenant_id = new.tenant_id;
  end if;
  return new;
end; $$;

create or replace function public.handle_visit_locker_exit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.locker_id is not null
     and new.exit_time is not null
     and (old.exit_time is null or old.exit_time <> new.exit_time) then
    update public.lockers set status = 'available' where id = old.locker_id;
  end if;
  return new;
end; $$;

create trigger visits_locker_entry after insert on public.visits
  for each row execute function public.handle_visit_locker_entry();
create trigger visits_locker_exit after update on public.visits
  for each row execute function public.handle_visit_locker_exit();

-- 3. Session slots
create type public.session_gender as enum ('any','male','female');
create type public.session_slot_status as enum ('scheduled','cancelled');

create table public.session_slots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null default 20 check (capacity > 0),
  gender_restriction public.session_gender not null default 'any',
  price_override integer,
  status public.session_slot_status not null default 'scheduled',
  color text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.session_slots to authenticated;
grant all on public.session_slots to service_role;
alter table public.session_slots enable row level security;

create policy "slots tenant read"
  on public.session_slots for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());
create policy "slots staff insert"
  on public.session_slots for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  );
create policy "slots staff update"
  on public.session_slots for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  );
create policy "slots admin delete"
  on public.session_slots for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create trigger session_slots_set_updated_at before update on public.session_slots
  for each row execute function public.set_updated_at();
create trigger session_slots_audit
  after insert or update or delete on public.session_slots
  for each row execute function public.write_audit();
create index session_slots_tenant_start_idx on public.session_slots(tenant_id, starts_at);

-- 4. Reservations
create type public.reservation_status as enum ('reserved','checked_in','no_show','cancelled');
create type public.reservation_source as enum ('staff','customer_portal');

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  session_slot_id uuid not null references public.session_slots(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  status public.reservation_status not null default 'reserved',
  source public.reservation_source not null default 'staff',
  created_by uuid references auth.users(id),
  checked_in_visit_id uuid references public.visits(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_slot_id, customer_id)
);
grant select, insert, update, delete on public.reservations to authenticated;
grant all on public.reservations to service_role;
alter table public.reservations enable row level security;

create policy "reservations read"
  on public.reservations for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    or public.is_my_customer(customer_id)
    or public.is_super_admin()
  );
create policy "reservations staff insert"
  on public.reservations for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and (
      public.has_tenant_role('tenant_admin')
      or public.has_tenant_role('receptionist')
      or public.is_my_customer(customer_id)
    )
  );
create policy "reservations staff update"
  on public.reservations for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      public.has_tenant_role('tenant_admin')
      or public.has_tenant_role('receptionist')
      or public.is_my_customer(customer_id)
    )
  );
create policy "reservations admin delete"
  on public.reservations for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin'));

create trigger reservations_set_updated_at before update on public.reservations
  for each row execute function public.set_updated_at();
create trigger reservations_audit
  after insert or update or delete on public.reservations
  for each row execute function public.write_audit();
create index reservations_slot_idx on public.reservations(session_slot_id);
create index reservations_customer_idx on public.reservations(customer_id);

-- 5. Auto-link reservation on visit insert
create or replace function public.link_reservation_on_visit()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.reservations%rowtype;
begin
  select * into r from public.reservations res
    join public.session_slots s on s.id = res.session_slot_id
   where res.customer_id = new.customer_id
     and res.tenant_id = new.tenant_id
     and res.status = 'reserved'
     and new.entry_time between s.starts_at - interval '30 minutes' and s.ends_at
   order by s.starts_at asc
   limit 1;
  if found then
    update public.reservations
       set status = 'checked_in', checked_in_visit_id = new.id
     where id = r.id;
  end if;
  return new;
end; $$;
create trigger visits_link_reservation after insert on public.visits
  for each row execute function public.link_reservation_on_visit();

-- 6. RPCs
create or replace function public.book_slot(_slot_id uuid)
returns public.reservations
language plpgsql security definer set search_path = public as $$
declare
  slot public.session_slots%rowtype;
  cust public.customers%rowtype;
  taken integer;
  row public.reservations;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into slot from public.session_slots where id = _slot_id;
  if not found or slot.status <> 'scheduled' then raise exception 'slot_unavailable'; end if;
  if slot.starts_at <= now() then raise exception 'slot_in_past'; end if;

  select * into cust from public.customers
   where user_id = auth.uid() and tenant_id = slot.tenant_id
   limit 1;
  if not found then raise exception 'customer_not_linked'; end if;

  if slot.gender_restriction = 'male' and coalesce(cust.gender::text,'') <> 'male' then
    raise exception 'gender_restricted';
  end if;
  if slot.gender_restriction = 'female' and coalesce(cust.gender::text,'') <> 'female' then
    raise exception 'gender_restricted';
  end if;

  select count(*) into taken from public.reservations
   where session_slot_id = slot.id and status in ('reserved','checked_in');
  if taken >= slot.capacity then raise exception 'slot_full'; end if;

  insert into public.reservations(tenant_id, session_slot_id, customer_id, source, created_by)
  values (slot.tenant_id, slot.id, cust.id, 'customer_portal', auth.uid())
  on conflict (session_slot_id, customer_id) do update set status = 'reserved'
  returning * into row;
  return row;
end; $$;

create or replace function public.cancel_reservation(_id uuid)
returns public.reservations
language plpgsql security definer set search_path = public as $$
declare
  r public.reservations;
  slot public.session_slots%rowtype;
  cust public.customers%rowtype;
  is_staff boolean;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into r from public.reservations where id = _id;
  if not found then raise exception 'not_found'; end if;
  select * into slot from public.session_slots where id = r.session_slot_id;
  select * into cust from public.customers where id = r.customer_id;

  is_staff := public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist');
  if not is_staff and cust.user_id <> auth.uid() then
    raise exception 'not_authorized';
  end if;
  if not is_staff and slot.starts_at <= now() + interval '2 hours' then
    raise exception 'cancel_window_closed';
  end if;

  update public.reservations set status = 'cancelled' where id = _id returning * into r;
  return r;
end; $$;
