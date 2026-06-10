
-- 1. Suppliers
CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  contact_name text,
  phone text,
  email text,
  address text,
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suppliers TO authenticated;
GRANT ALL ON public.suppliers TO service_role;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "suppliers tenant read" ON public.suppliers
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());
CREATE POLICY "suppliers admin write" ON public.suppliers
  FOR ALL TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'));

CREATE TRIGGER suppliers_set_updated_at BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_suppliers_tenant ON public.suppliers(tenant_id) WHERE active;

-- 2. Stock movements
CREATE TYPE public.stock_movement_kind AS ENUM (
  'receive','adjustment','sale','void','count','waste','transfer_out','transfer_in','initial'
);

CREATE TABLE public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  kind public.stock_movement_kind NOT NULL,
  qty numeric NOT NULL,                          -- signed: +receive, -sale, etc.
  unit_cost numeric,                             -- per-unit cost when applicable
  balance_after numeric,                         -- snapshot of stock_qty after this move
  reason text,
  note text,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  sale_id uuid REFERENCES public.sales(id) ON DELETE SET NULL,
  reference text,                                -- PO #, invoice #, etc.
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "stock_movements tenant read" ON public.stock_movements
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());
CREATE POLICY "stock_movements staff insert" ON public.stock_movements
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id()
    AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('shopkeeper')));

CREATE INDEX idx_stock_movements_product ON public.stock_movements(product_id, created_at DESC);
CREATE INDEX idx_stock_movements_tenant ON public.stock_movements(tenant_id, created_at DESC);

-- 3. Products enhancements
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS reorder_point integer,
  ADD COLUMN IF NOT EXISTS reorder_qty integer,
  ADD COLUMN IF NOT EXISTS avg_cost numeric;

-- 4. RPC: receive stock (updates weighted-average cost)
CREATE OR REPLACE FUNCTION public.receive_stock(
  _product_id uuid,
  _qty numeric,
  _unit_cost numeric DEFAULT NULL,
  _supplier_id uuid DEFAULT NULL,
  _reference text DEFAULT NULL,
  _note text DEFAULT NULL
) RETURNS public.stock_movements
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t uuid := public.current_tenant_id();
  p public.products%ROWTYPE;
  new_qty numeric;
  new_avg numeric;
  mv public.stock_movements;
BEGIN
  IF t IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('shopkeeper')) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF _qty IS NULL OR _qty <= 0 THEN RAISE EXCEPTION 'invalid_qty'; END IF;

  SELECT * INTO p FROM public.products WHERE id = _product_id AND tenant_id = t FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;

  new_qty := coalesce(p.stock_qty, 0) + _qty;

  -- weighted average cost
  IF _unit_cost IS NOT NULL AND _unit_cost >= 0 THEN
    new_avg := (
      (coalesce(p.avg_cost, p.cost, 0) * coalesce(p.stock_qty, 0))
      + (_unit_cost * _qty)
    ) / NULLIF(new_qty, 0);
  ELSE
    new_avg := p.avg_cost;
  END IF;

  UPDATE public.products
     SET stock_qty = new_qty,
         avg_cost = coalesce(new_avg, avg_cost),
         cost = coalesce(_unit_cost, cost)
   WHERE id = p.id;

  INSERT INTO public.stock_movements(
    tenant_id, product_id, kind, qty, unit_cost, balance_after,
    supplier_id, reference, note, created_by
  ) VALUES (
    t, p.id, 'receive', _qty, _unit_cost, new_qty,
    _supplier_id, nullif(_reference,''), nullif(_note,''), auth.uid()
  ) RETURNING * INTO mv;

  RETURN mv;
END $$;

-- 5. RPC: adjust stock (positive or negative delta with reason)
CREATE OR REPLACE FUNCTION public.adjust_stock(
  _product_id uuid,
  _delta numeric,
  _reason text,
  _note text DEFAULT NULL,
  _kind public.stock_movement_kind DEFAULT 'adjustment'
) RETURNS public.stock_movements
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t uuid := public.current_tenant_id();
  p public.products%ROWTYPE;
  new_qty numeric;
  mv public.stock_movements;
BEGIN
  IF t IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('shopkeeper')) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF _delta IS NULL OR _delta = 0 THEN RAISE EXCEPTION 'invalid_delta'; END IF;
  IF _kind NOT IN ('adjustment','waste','transfer_in','transfer_out','initial') THEN
    RAISE EXCEPTION 'invalid_kind';
  END IF;

  SELECT * INTO p FROM public.products WHERE id = _product_id AND tenant_id = t FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;

  new_qty := coalesce(p.stock_qty, 0) + _delta;
  UPDATE public.products SET stock_qty = new_qty WHERE id = p.id;

  INSERT INTO public.stock_movements(
    tenant_id, product_id, kind, qty, balance_after, reason, note, created_by
  ) VALUES (
    t, p.id, _kind, _delta, new_qty, nullif(_reason,''), nullif(_note,''), auth.uid()
  ) RETURNING * INTO mv;

  RETURN mv;
END $$;

-- 6. RPC: stock count (set absolute counted qty, log variance)
CREATE OR REPLACE FUNCTION public.count_stock(
  _product_id uuid,
  _counted_qty numeric,
  _note text DEFAULT NULL
) RETURNS public.stock_movements
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t uuid := public.current_tenant_id();
  p public.products%ROWTYPE;
  variance numeric;
  mv public.stock_movements;
BEGIN
  IF t IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('shopkeeper')) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF _counted_qty IS NULL OR _counted_qty < 0 THEN RAISE EXCEPTION 'invalid_count'; END IF;

  SELECT * INTO p FROM public.products WHERE id = _product_id AND tenant_id = t FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;

  variance := _counted_qty - coalesce(p.stock_qty, 0);
  UPDATE public.products SET stock_qty = _counted_qty WHERE id = p.id;

  INSERT INTO public.stock_movements(
    tenant_id, product_id, kind, qty, balance_after, reason, note, created_by
  ) VALUES (
    t, p.id, 'count', variance, _counted_qty,
    'Physical count', nullif(_note,''), auth.uid()
  ) RETURNING * INTO mv;

  RETURN mv;
END $$;

-- 7. Auto-log sale stock movements
CREATE OR REPLACE FUNCTION public.log_sale_stock_movement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE bal numeric;
BEGIN
  IF NEW.kind = 'product' AND NEW.product_id IS NOT NULL THEN
    SELECT stock_qty INTO bal FROM public.products WHERE id = NEW.product_id;
    INSERT INTO public.stock_movements(
      tenant_id, product_id, kind, qty, balance_after, sale_id, created_by
    ) VALUES (
      NEW.tenant_id, NEW.product_id, 'sale', -NEW.qty, bal, NEW.sale_id, auth.uid()
    );
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS sale_item_stock_movement ON public.sale_items;
CREATE TRIGGER sale_item_stock_movement
  AFTER INSERT ON public.sale_items
  FOR EACH ROW EXECUTE FUNCTION public.log_sale_stock_movement();

-- Void: log positive restock movement
CREATE OR REPLACE FUNCTION public.log_void_stock_movement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE it public.sale_items%ROWTYPE; bal numeric;
BEGIN
  IF OLD.status = 'voided' OR NEW.status <> 'voided' THEN RETURN NEW; END IF;
  FOR it IN SELECT * FROM public.sale_items WHERE sale_id = NEW.id LOOP
    IF it.kind = 'product' AND it.product_id IS NOT NULL THEN
      SELECT stock_qty INTO bal FROM public.products WHERE id = it.product_id;
      INSERT INTO public.stock_movements(
        tenant_id, product_id, kind, qty, balance_after, sale_id, reason, created_by
      ) VALUES (
        it.tenant_id, it.product_id, 'void', it.qty, bal, NEW.id, 'Sale voided', auth.uid()
      );
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS sale_void_stock_movement ON public.sales;
CREATE TRIGGER sale_void_stock_movement
  AFTER UPDATE OF status ON public.sales
  FOR EACH ROW EXECUTE FUNCTION public.log_void_stock_movement();

-- 8. Update low-stock notification to also fire on reorder_point
CREATE OR REPLACE FUNCTION public.notify_low_stock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE threshold integer;
BEGIN
  threshold := coalesce(NEW.reorder_point, NEW.low_stock_threshold, 0);
  IF NEW.stock_qty IS NOT NULL
     AND threshold > 0
     AND NEW.stock_qty <= threshold
     AND (OLD.stock_qty IS NULL OR OLD.stock_qty > threshold)
  THEN
    INSERT INTO public.system_notifications(tenant_id, audience, kind, title, body, link)
    VALUES (NEW.tenant_id, 'tenant_admin', 'low_stock',
            'Low stock: ' || NEW.name,
            'Only ' || NEW.stock_qty || ' left in stock.',
            '/app/products');
    INSERT INTO public.system_notifications(tenant_id, audience, kind, title, body, link)
    VALUES (NEW.tenant_id, 'shopkeeper', 'low_stock',
            'Low stock: ' || NEW.name,
            'Only ' || NEW.stock_qty || ' left in stock.',
            '/app/products');
  END IF;
  RETURN NEW;
END $$;
