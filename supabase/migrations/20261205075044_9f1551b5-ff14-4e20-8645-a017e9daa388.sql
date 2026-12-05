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
  if new.payment_status = 'paid' then
    if new.settled_sale_id is null then raise exception 'payment_sale_required'; end if;
    if not public.can_manage_accounting(new.tenant_id) then raise exception 'payment_not_authorized'; end if;
    if not exists (
      select 1 from public.sales s
      where s.id = new.settled_sale_id and s.tenant_id = new.tenant_id
        and s.customer_id = new.customer_id and s.total = new.price and s.status = 'completed'
    ) then
      raise exception 'payment_sale_required';
    end if;
  elsif new.settled_sale_id is not null or new.paid_at is not null then
    raise exception 'invalid_payment_state';
  end if;
  if tg_op = 'UPDATE' and old.payment_status = 'paid' and (
    new.payment_status <> 'paid' or new.settled_sale_id is distinct from old.settled_sale_id
    or new.price <> old.price
  ) then
    raise exception 'paid_rental_immutable';
  end if;
  if tg_op = 'UPDATE' and (new.payment_status, new.settled_sale_id) is distinct from (old.payment_status, old.settled_sale_id)
     and not public.can_manage_accounting(new.tenant_id) then
    raise exception 'payment_not_authorized';
  end if;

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

create or replace function public.validate_locker_occupancy()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.status = 'assigned' and old.status is distinct from 'assigned'
     and not exists (select 1 from public.locker_rentals r where r.locker_id = new.id and r.status = 'active')
     and not exists (select 1 from public.visits v where v.locker_id = new.id and v.exit_time is null) then
    raise exception 'locker_assignment_required';
  end if;
  if new.status = 'available' and old.status is distinct from 'available'
     and (
       exists (select 1 from public.locker_rentals r where r.locker_id = new.id and r.status = 'active')
       or exists (select 1 from public.visits v where v.locker_id = new.id and v.exit_time is null)
     ) then
    raise exception 'locker_status_locked';
  end if;
  if old.status = 'assigned' and new.status in ('maintenance', 'out_of_order')
     and exists (select 1 from public.locker_rentals r where r.locker_id = new.id and r.status = 'active') then
    raise exception 'locker_status_locked';
  end if;
  return new;
end;
$$;

create trigger lockers_validate_occupancy before update on public.lockers
  for each row execute function public.validate_locker_occupancy();