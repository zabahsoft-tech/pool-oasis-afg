ALTER TABLE public.tenants
  ADD COLUMN locker_price_week integer NOT NULL DEFAULT 0 CHECK (locker_price_week >= 0),
  ADD COLUMN locker_price_month integer NOT NULL DEFAULT 0 CHECK (locker_price_month >= 0);

CREATE OR REPLACE FUNCTION public.locker_rental_total(_tenant_id uuid, _starts_on date, _ends_on date)
RETURNS integer LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  select (d / 30) * t.locker_price_month + ((d % 30) / 7) * t.locker_price_week + ((d % 30) % 7) * t.locker_rental_price
  from public.tenants t, (select (_ends_on - _starts_on) + 1 as d) x
  where t.id = _tenant_id
$$;

DO $do$
DECLARE _src text;
BEGIN
  SELECT pg_get_functiondef('public.assign_locker_rental(uuid,uuid,date,date,integer,text,text,payment_method)'::regprocedure) INTO _src;
  _src := replace(_src,
    'select t.locker_rental_price * ((_ends_on - _starts_on) + 1) into _price
    from public.tenants t where t.id = _tenant_id;',
    '_price := public.locker_rental_total(_tenant_id, _starts_on, _ends_on);');
  IF position('locker_rental_total' in _src) = 0 THEN RAISE EXCEPTION 'patch_failed'; END IF;
  EXECUTE _src;
  SELECT pg_get_functiondef('public.update_locker_rental(uuid,date,integer,text)'::regprocedure) INTO _src;
  _src := replace(_src, '_rate * ((_ends_on - _rental.starts_on) + 1)',
    'public.locker_rental_total(_rental.tenant_id, _rental.starts_on, _ends_on)');
  IF position('locker_rental_total' in _src) = 0 THEN RAISE EXCEPTION 'patch_failed2'; END IF;
  EXECUTE _src;
END $do$;