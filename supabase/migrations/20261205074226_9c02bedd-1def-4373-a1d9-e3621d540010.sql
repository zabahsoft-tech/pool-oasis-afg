alter type public.sale_item_kind add value if not exists 'locker';

alter table public.locker_rentals
  add column payment_status text not null default 'due',
  add column payment_method public.payment_method,
  add column paid_at timestamptz,
  add column settled_sale_id uuid references public.sales(id) on delete restrict,
  add constraint locker_rentals_payment_status_valid check (payment_status in ('due', 'paid'));

create unique index locker_rentals_settled_sale_idx on public.locker_rentals(settled_sale_id) where settled_sale_id is not null;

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
  if new.payment_status = 'paid' and new.settled_sale_id is null then raise exception 'payment_sale_required'; end if;
  if new.payment_status = 'due' and (new.settled_sale_id is not null or new.paid_at is not null) then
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

drop function public.assign_locker_rental(uuid, uuid, date, date, integer, text);
create function public.assign_locker_rental(
  _locker_id uuid,
  _customer_id uuid,
  _starts_on date,
  _ends_on date,
  _price integer,
  _notes text,
  _payment_status text,
  _payment_method public.payment_method
)
returns public.locker_rentals
language plpgsql
security invoker
set search_path = public
as $$
declare
  _tenant_id uuid := public.current_tenant_id();
  _locker public.lockers%rowtype;
  _rental public.locker_rentals;
  _sale_id uuid;
  _shift_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if _tenant_id is null or not (public.has_tenant_role('tenant_admin') or public.has_tenant_role('receptionist')) then
    raise exception 'not_authorized';
  end if;
  if _starts_on is null or _ends_on is null or _starts_on < current_date or _ends_on < _starts_on then
    raise exception 'invalid_rental_dates';
  end if;
  if _price is null or _price < 0 then raise exception 'invalid_rental_price'; end if;
  if _payment_status not in ('due', 'paid') then raise exception 'invalid_payment_state'; end if;
  if _payment_status = 'paid' and (_price = 0 or not public.can_manage_accounting(_tenant_id)) then
    raise exception 'payment_not_authorized';
  end if;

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

  if _payment_status = 'paid' then
    select id into _shift_id from public.cashbox_sessions
      where operator_id = auth.uid() and tenant_id = _tenant_id and status = 'open'
      order by opened_at desc limit 1;
    insert into public.sales(
      tenant_id, customer_id, cashbox_session_id, operator_id, subtotal, discount, total,
      payment_method, status, notes
    ) values (
      _tenant_id, _customer_id, _shift_id, auth.uid(), _price, 0, _price,
      coalesce(_payment_method, 'cash'), 'completed',
      'Locker ' || _locker.code || ': ' || _starts_on || ' to ' || _ends_on
    ) returning id into _sale_id;
    insert into public.sale_items(sale_id, tenant_id, kind, qty, unit_price, line_total)
      values (_sale_id, _tenant_id, 'locker', 1, _price, _price);
    update public.locker_rentals
      set payment_status = 'paid', payment_method = coalesce(_payment_method, 'cash'),
          paid_at = now(), settled_sale_id = _sale_id
      where id = _rental.id returning * into _rental;
  end if;
  return _rental;
end;
$$;

create or replace function public.settle_locker_rental(
  _id uuid,
  _payment_method public.payment_method
)
returns public.locker_rentals
language plpgsql
security invoker
set search_path = public
as $$
declare
  _rental public.locker_rentals;
  _sale_id uuid;
  _shift_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into _rental from public.locker_rentals
    where id = _id and tenant_id = public.current_tenant_id() and payment_status = 'due' for update;
  if not found then raise exception 'rental_not_found'; end if;
  if _rental.price = 0 or not public.can_manage_accounting(_rental.tenant_id) then
    raise exception 'payment_not_authorized';
  end if;

  select id into _shift_id from public.cashbox_sessions
    where operator_id = auth.uid() and tenant_id = _rental.tenant_id and status = 'open'
    order by opened_at desc limit 1;
  insert into public.sales(
    tenant_id, customer_id, cashbox_session_id, operator_id, subtotal, discount, total,
    payment_method, status, notes
  ) values (
    _rental.tenant_id, _rental.customer_id, _shift_id, auth.uid(), _rental.price, 0, _rental.price,
    coalesce(_payment_method, 'cash'), 'completed', 'Locker rental ' || _rental.id
  ) returning id into _sale_id;
  insert into public.sale_items(sale_id, tenant_id, kind, qty, unit_price, line_total)
    values (_sale_id, _rental.tenant_id, 'locker', 1, _rental.price, _rental.price);
  update public.locker_rentals
    set payment_status = 'paid', payment_method = coalesce(_payment_method, 'cash'),
        paid_at = now(), settled_sale_id = _sale_id
    where id = _rental.id returning * into _rental;
  return _rental;
end;
$$;

revoke execute on function public.assign_locker_rental(uuid, uuid, date, date, integer, text, text, public.payment_method) from public, anon;
revoke execute on function public.settle_locker_rental(uuid, public.payment_method) from public, anon;
grant execute on function public.assign_locker_rental(uuid, uuid, date, date, integer, text, text, public.payment_method) to authenticated, service_role;
grant execute on function public.settle_locker_rental(uuid, public.payment_method) to authenticated, service_role;