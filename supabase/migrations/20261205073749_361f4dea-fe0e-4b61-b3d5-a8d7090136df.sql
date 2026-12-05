create table public.locker_rentals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  locker_id uuid not null references public.lockers(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete restrict,
  starts_on date not null,
  ends_on date not null,
  price integer not null,
  status text not null default 'active',
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint locker_rentals_dates_valid check (ends_on >= starts_on),
  constraint locker_rentals_price_valid check (price >= 0),
  constraint locker_rentals_status_valid check (status in ('active', 'ended', 'cancelled'))
);

grant select on public.locker_rentals to authenticated;
grant all on public.locker_rentals to service_role;
alter table public.locker_rentals enable row level security;

create policy "locker rentals tenant read"
  on public.locker_rentals for select to authenticated
  using (tenant_id = public.current_tenant_id() or public.is_super_admin());

create unique index locker_rentals_one_active_per_locker
  on public.locker_rentals(locker_id) where status = 'active';
create index locker_rentals_tenant_dates_idx
  on public.locker_rentals(tenant_id, starts_on, ends_on);
create index locker_rentals_customer_idx
  on public.locker_rentals(customer_id, created_at desc);

create trigger locker_rentals_set_updated_at before update on public.locker_rentals
  for each row execute function public.set_updated_at();
create trigger locker_rentals_audit
  after insert or update or delete on public.locker_rentals
  for each row execute function public.write_audit();

create or replace function public.assign_locker_rental(
  _locker_id uuid,
  _customer_id uuid,
  _starts_on date,
  _ends_on date,
  _price integer,
  _notes text default null
)
returns public.locker_rentals
language plpgsql
security definer
set search_path = public
as $$
declare
  _tenant_id uuid := public.current_tenant_id();
  _locker public.lockers%rowtype;
  _rental public.locker_rentals;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if _tenant_id is null or not (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist')) then
    raise exception 'not_authorized';
  end if;
  if _starts_on is null or _ends_on is null or _starts_on < current_date or _ends_on < _starts_on then
    raise exception 'invalid_rental_dates';
  end if;
  if _price is null or _price < 0 then raise exception 'invalid_rental_price'; end if;

  select * into _locker from public.lockers
    where id = _locker_id and tenant_id = _tenant_id for update;
  if not found then raise exception 'locker_not_found'; end if;
  if _locker.status in ('maintenance', 'out_of_order') then raise exception 'locker_unavailable'; end if;

  if not exists (
    select 1 from public.customers
    where id = _customer_id and tenant_id = _tenant_id and status = 'active'
  ) then
    raise exception 'customer_not_found';
  end if;

  update public.locker_rentals
    set status = 'ended', updated_at = now()
    where locker_id = _locker_id and status = 'active' and ends_on < current_date;

  if exists (select 1 from public.locker_rentals where locker_id = _locker_id and status = 'active') then
    raise exception 'locker_already_rented';
  end if;
  if exists (select 1 from public.visits where locker_id = _locker_id and exit_time is null) then
    raise exception 'locker_in_use';
  end if;

  insert into public.locker_rentals(
    tenant_id, locker_id, customer_id, starts_on, ends_on, price, notes, created_by
  ) values (
    _tenant_id, _locker_id, _customer_id, _starts_on, _ends_on, _price, nullif(btrim(_notes), ''), auth.uid()
  ) returning * into _rental;

  update public.lockers set status = 'assigned' where id = _locker_id;
  return _rental;
end;
$$;

create or replace function public.update_locker_rental(
  _id uuid,
  _ends_on date,
  _price integer,
  _notes text default null
)
returns public.locker_rentals
language plpgsql
security definer
set search_path = public
as $$
declare _rental public.locker_rentals;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist')) then
    raise exception 'not_authorized';
  end if;
  select * into _rental from public.locker_rentals
    where id = _id and tenant_id = public.current_tenant_id() and status = 'active' for update;
  if not found then raise exception 'rental_not_found'; end if;
  if _ends_on is null or _ends_on < _rental.starts_on or _ends_on < current_date then
    raise exception 'invalid_rental_dates';
  end if;
  if _price is null or _price < 0 then raise exception 'invalid_rental_price'; end if;

  update public.locker_rentals
    set ends_on = _ends_on, price = _price, notes = nullif(btrim(_notes), '')
    where id = _id returning * into _rental;
  return _rental;
end;
$$;

create or replace function public.end_locker_rental(_id uuid)
returns public.locker_rentals
language plpgsql
security definer
set search_path = public
as $$
declare _rental public.locker_rentals;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist')) then
    raise exception 'not_authorized';
  end if;
  update public.locker_rentals
    set status = 'ended', updated_at = now()
    where id = _id and tenant_id = public.current_tenant_id() and status = 'active'
    returning * into _rental;
  if not found then raise exception 'rental_not_found'; end if;

  update public.lockers l set status = 'available'
    where l.id = _rental.locker_id and l.status = 'assigned'
      and not exists (select 1 from public.visits v where v.locker_id = l.id and v.exit_time is null)
      and not exists (select 1 from public.locker_rentals r where r.locker_id = l.id and r.status = 'active');
  return _rental;
end;
$$;

create or replace function public.refresh_locker_rentals()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare _tenant_id uuid := public.current_tenant_id(); _count integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if _tenant_id is null or not (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist')) then
    raise exception 'not_authorized';
  end if;
  update public.locker_rentals
    set status = 'ended', updated_at = now()
    where tenant_id = _tenant_id and status = 'active' and ends_on < current_date;
  get diagnostics _count = row_count;

  update public.lockers l set status = 'available'
    where l.tenant_id = _tenant_id and l.status = 'assigned'
      and not exists (select 1 from public.visits v where v.locker_id = l.id and v.exit_time is null)
      and not exists (select 1 from public.locker_rentals r where r.locker_id = l.id and r.status = 'active');
  return _count;
end;
$$;

create or replace function public.handle_visit_locker_exit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.locker_id is not null and new.exit_time is not null
     and (old.exit_time is null or old.exit_time <> new.exit_time)
     and not exists (
       select 1 from public.visits v
       where v.locker_id = old.locker_id and v.exit_time is null and v.id <> new.id
     ) then
    update public.lockers l set status = 'available' where l.id = old.locker_id
      and not exists (
        select 1 from public.locker_rentals r
        where r.locker_id = l.id and r.status = 'active' and r.ends_on >= current_date
      );
  end if;
  return new;
end; $$;

revoke execute on function public.assign_locker_rental(uuid, uuid, date, date, integer, text) from public, anon;
revoke execute on function public.update_locker_rental(uuid, date, integer, text) from public, anon;
revoke execute on function public.end_locker_rental(uuid) from public, anon;
revoke execute on function public.refresh_locker_rentals() from public, anon;
grant execute on function public.assign_locker_rental(uuid, uuid, date, date, integer, text) to authenticated, service_role;
grant execute on function public.update_locker_rental(uuid, date, integer, text) to authenticated, service_role;
grant execute on function public.end_locker_rental(uuid) to authenticated, service_role;
grant execute on function public.refresh_locker_rentals() to authenticated, service_role;