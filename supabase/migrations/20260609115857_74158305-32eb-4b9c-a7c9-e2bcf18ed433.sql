
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS payment_due boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.visit_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  visit_id uuid NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('product','package')),
  product_id uuid REFERENCES public.products(id),
  package_id uuid REFERENCES public.packages(id),
  name text NOT NULL,
  qty integer NOT NULL DEFAULT 1,
  unit_price integer NOT NULL DEFAULT 0,
  line_total integer NOT NULL DEFAULT 0,
  settled_sale_id uuid REFERENCES public.sales(id),
  operator_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.visit_charges TO authenticated;
GRANT ALL ON public.visit_charges TO service_role;

ALTER TABLE public.visit_charges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant staff read visit_charges"
ON public.visit_charges FOR SELECT TO authenticated
USING (tenant_id = public.current_tenant_id());

CREATE POLICY "tenant staff write visit_charges"
ON public.visit_charges FOR INSERT TO authenticated
WITH CHECK (tenant_id = public.current_tenant_id()
  AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('receptionist') OR public.has_tenant_role('shopkeeper')));

CREATE POLICY "tenant staff update visit_charges"
ON public.visit_charges FOR UPDATE TO authenticated
USING (tenant_id = public.current_tenant_id())
WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY "tenant staff delete visit_charges"
ON public.visit_charges FOR DELETE TO authenticated
USING (tenant_id = public.current_tenant_id()
  AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('receptionist')));

CREATE INDEX IF NOT EXISTS visit_charges_visit_idx ON public.visit_charges(visit_id) WHERE settled_sale_id IS NULL;
