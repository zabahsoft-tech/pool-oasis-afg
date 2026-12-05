grant select, insert, update on public.locker_rentals to authenticated;

create policy "locker rentals staff insert"
  on public.locker_rentals for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  );

create policy "locker rentals staff update"
  on public.locker_rentals for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  );

drop policy "lockers admin update" on public.lockers;
create policy "lockers staff update"
  on public.lockers for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist'))
  );

create or replace function public.validate_locker_rental()
returns trigger language plpgsql security invoker set search_path = public as $$
declare _locker public.lockers%rowtype;
begin
  if new.tenant_id <> public.current_tenant_id()
     or not (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist')) then
    raise exception 'not_authorized';
  end if;
  if tg_op = 'UPDATE' and (
    new.tenant_id <> old.tenant_id or new.locker_id <> old.locker_id
    or new.customer_id <> old.customer_id or new.starts_on <> old.starts_on
  ) then
    raise exception 'rental_identity_immutable';
  end if;
  if tg_op = 'INSERT' and new.starts_on < current_date then raise exception 'invalid_rental_dates'; end if;
  if new.status = 'active' and new.ends_on < current_date then raise exception 'invalid_rental_dates'; end if;

  select * into _locker from public.lockers where id = new.locker_id and tenant_id = new.tenant_id;
  if not found then raise exception 'locker_not_found'; end if;
  if new.status = 'active' and _locker.status in ('maintenance', 'out_of_order') then
    raise exception 'locker_unavailable';
  end if;
  if not exists (
    select 1 from public.customers
    where id = new.customer_id and tenant_id = new.tenant_id and status = 'active'
  ) then
    raise exception 'customer_not_found';
  end if;
  return new;
end;
$$;

create trigger locker_rentals_validate before insert or update on public.locker_rentals
  for each row execute function public.validate_locker_rental();

create or replace function public.sync_locker_after_rental()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.status = 'active' then
    update public.lockers set status = 'assigned'
      where id = new.locker_id and status not in ('maintenance', 'out_of_order');
  elsif tg_op = 'UPDATE' and old.status = 'active' then
    update public.lockers l set status = 'available'
      where l.id = old.locker_id and l.status = 'assigned'
        and not exists (select 1 from public.visits v where v.locker_id = l.id and v.exit_time is null)
        and not exists (select 1 from public.locker_rentals r where r.locker_id = l.id and r.status = 'active');
  end if;
  return new;
end;
$$;

create trigger locker_rentals_sync_locker after insert or update on public.locker_rentals
  for each row execute function public.sync_locker_after_rental();

alter function public.assign_locker_rental(uuid, uuid, date, date, integer, text) security invoker;
alter function public.update_locker_rental(uuid, date, integer, text) security invoker;
alter function public.end_locker_rental(uuid) security invoker;
alter function public.refresh_locker_rentals() security invoker;

create index locker_rentals_created_by_idx on public.locker_rentals(created_by);