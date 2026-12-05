ALTER TABLE public.tenants
  ADD COLUMN locker_rental_price integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT tenants_locker_rental_price_nonnegative CHECK (locker_rental_price >= 0);

COMMENT ON COLUMN public.tenants.locker_rental_price IS 'Standard total price in AFN for each new locker rental, regardless of locker or rental duration.';

CREATE OR REPLACE FUNCTION public.assign_locker_rental(_locker_id uuid, _customer_id uuid, _starts_on date, _ends_on date, _price integer, _notes text, _payment_status text, _payment_method payment_method)
RETURNS locker_rentals
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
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

  -- The tenant setting is authoritative; the legacy _price argument cannot override it.
  select t.locker_rental_price into _price
    from public.tenants t where t.id = _tenant_id;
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
$function$;

CREATE OR REPLACE FUNCTION public.update_locker_rental(_id uuid, _ends_on date, _price integer, _notes text DEFAULT NULL::text)
RETURNS locker_rentals
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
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

  -- Preserve the agreed price. _price remains in the signature for API compatibility.
  update public.locker_rentals
    set ends_on = _ends_on, notes = nullif(btrim(_notes), '')
    where id = _id returning * into _rental;
  return _rental;
end;
$function$;