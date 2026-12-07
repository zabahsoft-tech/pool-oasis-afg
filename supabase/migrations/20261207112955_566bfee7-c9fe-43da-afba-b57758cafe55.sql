ALTER TABLE public.entry_fee_discounts ADD COLUMN IF NOT EXISTS starts_on date, ADD COLUMN IF NOT EXISTS ends_on date;

CREATE OR REPLACE FUNCTION public.validate_discount_dates() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.starts_on IS NOT NULL AND NEW.ends_on IS NOT NULL AND NEW.ends_on < NEW.starts_on THEN RAISE EXCEPTION 'discount_dates_invalid'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS validate_discount_dates ON public.entry_fee_discounts;
CREATE TRIGGER validate_discount_dates BEFORE INSERT OR UPDATE ON public.entry_fee_discounts FOR EACH ROW EXECUTE FUNCTION public.validate_discount_dates();

CREATE OR REPLACE FUNCTION public.compute_entry_fee(_customer_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  t uuid := public.current_tenant_id();
  c public.customers%rowtype;
  cat text; base int := 0; best_pct int := 0; best_name text;
BEGIN
 IF NOT public.can_view_accounting() AND NOT public.is_my_customer(_customer_id) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  if t is null then raise exception 'no_tenant'; end if;
  select * into c from public.customers where id = _customer_id and tenant_id = t;
  if not found then raise exception 'customer_not_found'; end if;
  cat := coalesce(nullif(c.entry_category,''), case when c.gender::text = 'female' then 'female' else 'male' end);
  select price into base from public.entry_fees where tenant_id = t and category = cat and active = true;
  base := coalesce(base, 0);
  select percent_off, name into best_pct, best_name
    from public.entry_fee_discounts d
   where d.tenant_id = t and d.active = true
     and (d.starts_on is null or current_date >= d.starts_on)
     and (d.ends_on is null or current_date <= d.ends_on)
     and (cardinality(d.days_of_week) = 0 or extract(dow from now())::int = ANY (d.days_of_week))
     and (now()::time between d.start_time and d.end_time)
     and (cardinality(d.categories) = 0 or cat = ANY (d.categories))
   order by d.percent_off desc limit 1;
  best_pct := coalesce(best_pct, 0);
  return jsonb_build_object('category', cat, 'base', base, 'discount_percent', best_pct, 'discount_name', best_name, 'final', greatest(0, base - (base * best_pct / 100)));
end; $function$;