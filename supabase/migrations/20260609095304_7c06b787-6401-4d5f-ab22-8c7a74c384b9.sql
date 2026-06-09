
-- 1. Extend sale_item_kind enum
ALTER TYPE public.sale_item_kind ADD VALUE IF NOT EXISTS 'entry';

-- 2. Add explicit entry category override to customers (nullable; otherwise derived from gender)
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS entry_category text;

-- 3. Entry fees table (one row per category per tenant)
CREATE TABLE IF NOT EXISTS public.entry_fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('male','female','kid','senior')),
  price integer NOT NULL DEFAULT 0 CHECK (price >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, category)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.entry_fees TO authenticated;
GRANT ALL ON public.entry_fees TO service_role;

ALTER TABLE public.entry_fees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "entry_fees_select" ON public.entry_fees
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());
CREATE POLICY "entry_fees_admin_write" ON public.entry_fees
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'));

CREATE TRIGGER entry_fees_updated_at BEFORE UPDATE ON public.entry_fees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Entry fee discounts (day-of-week + time window)
CREATE TABLE IF NOT EXISTS public.entry_fee_discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  percent_off integer NOT NULL CHECK (percent_off > 0 AND percent_off <= 100),
  days_of_week integer[] NOT NULL DEFAULT '{}', -- 0=Sun..6=Sat; empty = every day
  start_time time NOT NULL DEFAULT '00:00',
  end_time time NOT NULL DEFAULT '23:59',
  categories text[] NOT NULL DEFAULT '{}', -- empty = applies to all
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.entry_fee_discounts TO authenticated;
GRANT ALL ON public.entry_fee_discounts TO service_role;

ALTER TABLE public.entry_fee_discounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "entry_fee_discounts_select" ON public.entry_fee_discounts
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());
CREATE POLICY "entry_fee_discounts_admin_write" ON public.entry_fee_discounts
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'));

CREATE TRIGGER entry_fee_discounts_updated_at BEFORE UPDATE ON public.entry_fee_discounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Update apply_sale_item to no-op for 'entry' kind (no stock, no membership creation)
CREATE OR REPLACE FUNCTION public.apply_sale_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  s public.sales%rowtype;
  p public.packages%rowtype;
  new_membership_id uuid;
begin
  select * into s from public.sales where id = new.sale_id;

  if new.kind = 'product' and new.product_id is not null then
    update public.products
       set stock_qty = case when stock_qty is null then null else stock_qty - new.qty end
     where id = new.product_id and tenant_id = new.tenant_id;
  elsif new.kind = 'membership' and new.package_id is not null then
    if s.customer_id is null then raise exception 'membership_requires_customer'; end if;
    select * into p from public.packages where id = new.package_id and tenant_id = new.tenant_id;
    if not found then raise exception 'package_not_found'; end if;
    insert into public.memberships(
      tenant_id, customer_id, package_id, starts_at,
      expires_at, entries_total, entries_used,
      price_paid, discount_percent_snapshot, status, sold_by
    ) values (
      new.tenant_id, s.customer_id, p.id, now(),
      case when p.duration_days is not null then now() + (p.duration_days || ' days')::interval else null end,
      p.entries_included, 0,
      new.line_total, p.discount_percent, 'active', s.operator_id
    ) returning id into new_membership_id;
    new.membership_id := new_membership_id;
  end if;
  -- 'entry' kind: no side effects
  return new;
end; $function$;

-- 6. Compute entrance fee for a customer right now
CREATE OR REPLACE FUNCTION public.compute_entry_fee(_customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  t uuid := public.current_tenant_id();
  c public.customers%rowtype;
  cat text;
  base int := 0;
  best_pct int := 0;
  best_name text;
begin
  if t is null then raise exception 'no_tenant'; end if;
  select * into c from public.customers where id = _customer_id and tenant_id = t;
  if not found then raise exception 'customer_not_found'; end if;

  cat := coalesce(
    nullif(c.entry_category,''),
    case when c.gender::text = 'female' then 'female'
         when c.gender::text = 'male'   then 'male'
         else 'male' end
  );

  select price into base from public.entry_fees
   where tenant_id = t and category = cat and active = true;
  base := coalesce(base, 0);

  select percent_off, name into best_pct, best_name
    from public.entry_fee_discounts d
   where d.tenant_id = t
     and d.active = true
     and (cardinality(d.days_of_week) = 0
          or extract(dow from now())::int = ANY (d.days_of_week))
     and (now()::time between d.start_time and d.end_time)
     and (cardinality(d.categories) = 0 or cat = ANY (d.categories))
   order by d.percent_off desc
   limit 1;

  best_pct := coalesce(best_pct, 0);

  return jsonb_build_object(
    'category', cat,
    'base', base,
    'discount_percent', best_pct,
    'discount_name', best_name,
    'final', greatest(0, base - (base * best_pct / 100))
  );
end; $function$;
