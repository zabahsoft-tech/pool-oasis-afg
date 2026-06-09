
-- 1. expense_templates table
CREATE TABLE public.expense_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  category public.expense_category NOT NULL DEFAULT 'other',
  default_amount integer NOT NULL DEFAULT 0 CHECK (default_amount >= 0),
  payment_method public.expense_payment_method NOT NULL DEFAULT 'cash',
  vendor text,
  note text,
  recurrence text NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none','daily','weekly','monthly')),
  recurrence_day integer,
  next_run_at date,
  last_run_at date,
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expense_templates TO authenticated;
GRANT ALL ON public.expense_templates TO service_role;

ALTER TABLE public.expense_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "templates tenant read" ON public.expense_templates
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.is_super_admin());

CREATE POLICY "templates admin insert" ON public.expense_templates
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'));

CREATE POLICY "templates admin update" ON public.expense_templates
  FOR UPDATE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'));

CREATE POLICY "templates admin delete" ON public.expense_templates
  FOR DELETE TO authenticated
  USING (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'));

CREATE TRIGGER expense_templates_set_updated_at
  BEFORE UPDATE ON public.expense_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. expenses: template_id + attachments
ALTER TABLE public.expenses
  ADD COLUMN template_id uuid REFERENCES public.expense_templates(id) ON DELETE SET NULL,
  ADD COLUMN attachments jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 3. Storage policies for expense-receipts bucket
-- Path: <tenant_id>/<expense_id|tmp>/<file>
CREATE POLICY "expense-receipts tenant read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'expense-receipts'
    AND (storage.foldername(name))[1]::uuid = public.current_tenant_id()
  );

CREATE POLICY "expense-receipts tenant insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'expense-receipts'
    AND (storage.foldername(name))[1]::uuid = public.current_tenant_id()
    AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('shopkeeper'))
  );

CREATE POLICY "expense-receipts tenant delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'expense-receipts'
    AND (storage.foldername(name))[1]::uuid = public.current_tenant_id()
    AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('shopkeeper'))
  );

-- 4. RPC: advance a template's next_run_at based on recurrence
CREATE OR REPLACE FUNCTION public._advance_template_next_run(_t public.expense_templates)
RETURNS date
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE base date := COALESCE(_t.next_run_at, current_date);
BEGIN
  IF _t.recurrence = 'daily' THEN
    RETURN base + 1;
  ELSIF _t.recurrence = 'weekly' THEN
    RETURN base + 7;
  ELSIF _t.recurrence = 'monthly' THEN
    RETURN (base + interval '1 month')::date;
  ELSE
    RETURN NULL;
  END IF;
END $$;

-- 5. RPC: create an expense from a template (quick add)
CREATE OR REPLACE FUNCTION public.create_expense_from_template(
  _template_id uuid,
  _amount integer DEFAULT NULL,
  _paid_at date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.expense_templates%ROWTYPE;
  new_id uuid;
BEGIN
  IF public.current_tenant_id() IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('shopkeeper')) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT * INTO t FROM public.expense_templates
   WHERE id = _template_id AND tenant_id = public.current_tenant_id();
  IF NOT FOUND THEN RAISE EXCEPTION 'template_not_found'; END IF;

  INSERT INTO public.expenses(tenant_id, category, amount, payment_method, paid_at, vendor, note, created_by, template_id)
  VALUES (
    t.tenant_id, t.category, COALESCE(_amount, t.default_amount),
    t.payment_method, COALESCE(_paid_at::timestamptz, now()),
    t.vendor, t.note, auth.uid(), t.id
  )
  RETURNING id INTO new_id;

  IF t.recurrence <> 'none' THEN
    UPDATE public.expense_templates
       SET last_run_at = current_date,
           next_run_at = public._advance_template_next_run(t)
     WHERE id = t.id;
  END IF;

  RETURN new_id;
END $$;

-- 6. RPC: run all due recurring templates for the current tenant
CREATE OR REPLACE FUNCTION public.run_due_expense_templates()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.expense_templates%ROWTYPE;
  created_count integer := 0;
  tid uuid := public.current_tenant_id();
BEGIN
  IF tid IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT public.has_tenant_role('tenant_admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;

  FOR t IN
    SELECT * FROM public.expense_templates
     WHERE tenant_id = tid
       AND active = true
       AND recurrence <> 'none'
       AND next_run_at IS NOT NULL
       AND next_run_at <= current_date
  LOOP
    INSERT INTO public.expenses(tenant_id, category, amount, payment_method, paid_at, vendor, note, created_by, template_id)
    VALUES (t.tenant_id, t.category, t.default_amount, t.payment_method,
            t.next_run_at::timestamptz, t.vendor, t.note, auth.uid(), t.id);

    UPDATE public.expense_templates
       SET last_run_at = current_date,
           next_run_at = public._advance_template_next_run(t)
     WHERE id = t.id;

    created_count := created_count + 1;
  END LOOP;

  RETURN created_count;
END $$;
