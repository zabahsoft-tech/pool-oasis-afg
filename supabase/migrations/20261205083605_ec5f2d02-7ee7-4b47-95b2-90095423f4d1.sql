COMMENT ON COLUMN public.tenants.locker_rental_price IS 'Daily locker rental rate in AFN; a rental total is this rate times its inclusive number of days.';

DO $do$
DECLARE _src text;
BEGIN
  SELECT pg_get_functiondef('public.assign_locker_rental(uuid,uuid,date,date,integer,text,text,payment_method)'::regprocedure) INTO _src;
  _src := replace(_src,
    'select t.locker_rental_price into _price
    from public.tenants t where t.id = _tenant_id;',
    'select t.locker_rental_price * ((_ends_on - _starts_on) + 1) into _price
    from public.tenants t where t.id = _tenant_id;');
  IF position('((_ends_on - _starts_on) + 1)' in _src) = 0 THEN RAISE EXCEPTION 'patch_failed'; END IF;
  EXECUTE _src;
END $do$;

CREATE OR REPLACE FUNCTION public.update_locker_rental(_id uuid, _ends_on date, _price integer, _notes text DEFAULT NULL::text)
RETURNS locker_rentals
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
declare _rental public.locker_rentals; _rate integer;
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

  if _rental.payment_status = 'due' then
    select locker_rental_price into _rate from public.tenants where id = _rental.tenant_id;
    update public.locker_rentals
      set ends_on = _ends_on, notes = nullif(btrim(_notes), ''),
          price = _rate * ((_ends_on - _rental.starts_on) + 1)
      where id = _id returning * into _rental;
  else
    update public.locker_rentals
      set ends_on = _ends_on, notes = nullif(btrim(_notes), '')
      where id = _id returning * into _rental;
  end if;
  return _rental;
end;
$function$;