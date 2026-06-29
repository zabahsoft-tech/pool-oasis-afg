
-- ENUM of supported document kinds
DO $$ BEGIN
  CREATE TYPE public.document_kind AS ENUM (
    'pos_receipt','membership_invoice','package_invoice','refund_slip',
    'membership_card','visit_pass','cashbox_report','expense_report','monthly_pnl',
    'welcome_letter','overdue_notice','suspension_notice'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE public.document_paper AS ENUM ('a4','letter','receipt80','receipt58','card');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- TEMPLATES
CREATE TABLE IF NOT EXISTS public.document_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  kind public.document_kind NOT NULL,
  name text NOT NULL,
  description text,
  html text NOT NULL DEFAULT '',
  css text NOT NULL DEFAULT '',
  paper public.document_paper NOT NULL DEFAULT 'a4',
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  source_global_id uuid REFERENCES public.document_templates(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS document_templates_tenant_kind_idx
  ON public.document_templates(tenant_id, kind);
CREATE UNIQUE INDEX IF NOT EXISTS document_templates_one_default_per_kind
  ON public.document_templates(tenant_id, kind)
  WHERE is_default AND tenant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS document_templates_one_global_default_per_kind
  ON public.document_templates(kind)
  WHERE is_default AND tenant_id IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_templates TO authenticated;
GRANT ALL ON public.document_templates TO service_role;

ALTER TABLE public.document_templates ENABLE ROW LEVEL SECURITY;

-- Read: globals readable by all authenticated; own-tenant readable by tenant members
CREATE POLICY "doc_templates_read_global_and_own"
  ON public.document_templates FOR SELECT TO authenticated
  USING (
    (tenant_id IS NULL AND is_active)
    OR tenant_id = public.current_tenant_id()
    OR public.is_super_admin()
  );

-- Tenant admin can CUD own-tenant templates
CREATE POLICY "doc_templates_tenant_admin_write"
  ON public.document_templates FOR INSERT TO authenticated
  WITH CHECK (
    (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
    OR public.is_super_admin()
  );
CREATE POLICY "doc_templates_tenant_admin_update"
  ON public.document_templates FOR UPDATE TO authenticated
  USING (
    (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
    OR public.is_super_admin()
  )
  WITH CHECK (
    (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
    OR public.is_super_admin()
  );
CREATE POLICY "doc_templates_tenant_admin_delete"
  ON public.document_templates FOR DELETE TO authenticated
  USING (
    (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))
    OR public.is_super_admin()
  );

CREATE TRIGGER document_templates_set_updated_at
  BEFORE UPDATE ON public.document_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RENDERS audit log
CREATE TABLE IF NOT EXISTS public.document_renders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  template_id uuid REFERENCES public.document_templates(id) ON DELETE SET NULL,
  kind public.document_kind NOT NULL,
  subject_id uuid,
  rendered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.document_renders TO authenticated;
GRANT ALL ON public.document_renders TO service_role;
ALTER TABLE public.document_renders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "doc_renders_read_own" ON public.document_renders
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id() OR public.is_super_admin());
CREATE POLICY "doc_renders_insert_own" ON public.document_renders
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() OR public.is_super_admin());

-- RPC: set default
CREATE OR REPLACE FUNCTION public.set_default_document_template(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.document_templates%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.document_templates WHERE id = _id;
  IF NOT FOUND THEN RAISE EXCEPTION 'template_not_found'; END IF;
  IF r.tenant_id IS NULL THEN
    IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
    UPDATE public.document_templates SET is_default = false
      WHERE tenant_id IS NULL AND kind = r.kind AND id <> _id;
  ELSE
    IF NOT (public.is_super_admin() OR (r.tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))) THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
    UPDATE public.document_templates SET is_default = false
      WHERE tenant_id = r.tenant_id AND kind = r.kind AND id <> _id;
  END IF;
  UPDATE public.document_templates SET is_default = true WHERE id = _id;
END $$;

-- RPC: copy global template into a tenant (or current tenant)
CREATE OR REPLACE FUNCTION public.seed_document_template_from_global(_global_id uuid, _tenant_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.document_templates%ROWTYPE; new_id uuid; target_tenant uuid;
BEGIN
  SELECT * INTO g FROM public.document_templates WHERE id = _global_id AND tenant_id IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'global_template_not_found'; END IF;
  target_tenant := COALESCE(_tenant_id, public.current_tenant_id());
  IF target_tenant IS NULL THEN RAISE EXCEPTION 'no_tenant'; END IF;
  IF NOT (public.is_super_admin() OR (target_tenant = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  INSERT INTO public.document_templates(tenant_id, kind, name, description, html, css, paper, is_active, source_global_id, created_by)
  VALUES (target_tenant, g.kind, g.name, g.description, g.html, g.css, g.paper, true, g.id, auth.uid())
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

-- Seed minimal global templates (one per kind)
INSERT INTO public.document_templates (tenant_id, kind, name, description, html, css, paper, is_default)
SELECT NULL, k::public.document_kind, n, d, h, c, p::public.document_paper, true
FROM (VALUES
  ('pos_receipt','POS Receipt (80mm)','Default thermal receipt',
    '<div class="r"><h2>{{tenant.name}}</h2><div class="muted">{{tenant.city}} · {{tenant.support_phone}}</div><hr/><div>#{{sale.number}} · {{format now "YYYY-MM-DD HH:mm"}}</div>{{#if customer.full_name}}<div>Customer: {{customer.full_name}}</div>{{/if}}<table>{{#each sale.items}}<tr><td>{{name}}</td><td class="r">{{qty}} × {{money price}}</td></tr>{{/each}}</table><hr/><div class="total">TOTAL: {{money sale.total}}</div><div class="muted">Paid by {{payment.method}}</div><p class="thx">Thank you!</p></div>',
    '.r{font-family:monospace;font-size:12px;width:72mm}.muted{color:#666}.r table{width:100%}.r .r{text-align:right}.total{font-weight:bold;font-size:14px;text-align:right}.thx{text-align:center;margin-top:8px}',
    'receipt80'),
  ('membership_invoice','Membership Invoice (A4)','Default A4 invoice for memberships',
    '<header><img src="{{tenant.logo_url}}" height="48"/><h1>{{tenant.name}}</h1></header><h2>Invoice #{{sale.number}}</h2><p>Date: {{format now "YYYY-MM-DD"}}</p><p>Customer: {{customer.full_name}}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead><tbody>{{#each sale.items}}<tr><td>{{name}}</td><td>{{qty}}</td><td>{{money price}}</td></tr>{{/each}}</tbody></table><h3>Total: {{money sale.total}}</h3>',
    'body{font-family:sans-serif;padding:24px}header{display:flex;align-items:center;gap:12px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ddd;padding:8px;text-align:left}',
    'a4'),
  ('package_invoice','Package Invoice (A4)','Default package invoice','<header><h1>{{tenant.name}}</h1></header><h2>Package #{{sale.number}}</h2><p>{{customer.full_name}}</p><p>Total: {{money sale.total}}</p>','body{font-family:sans-serif;padding:24px}','a4'),
  ('refund_slip','Refund Slip','Default refund slip','<h2>Refund — {{tenant.name}}</h2><p>Sale #{{sale.number}}</p><p>Amount: {{money sale.total}}</p>','body{font-family:sans-serif;padding:24px}','a4'),
  ('membership_card','Membership Card','Credit-card size membership card','<div class="card"><div class="brand">{{tenant.name}}</div><div class="name">{{customer.full_name}}</div><div class="code">{{customer.member_code}}</div><div class="exp">Valid until {{format membership.expires_at "YYYY-MM-DD"}}</div></div>','.card{width:85mm;height:54mm;background:{{tenant.brand_color}};color:#fff;padding:10px;border-radius:8px;font-family:sans-serif}.brand{font-weight:bold}.name{margin-top:18px;font-size:14px}.code{font-family:monospace;margin-top:6px}.exp{font-size:10px;margin-top:6px;opacity:.8}','card'),
  ('visit_pass','Visit Pass','Default day-pass ticket','<div><h2>{{tenant.name}} · Day Pass</h2><div>{{customer.full_name}}</div><div>{{format now "YYYY-MM-DD HH:mm"}}</div></div>','body{font-family:sans-serif;padding:16px;width:72mm}','receipt80'),
  ('cashbox_report','Cashbox Report','Default shift close report','<h1>Cashbox Report</h1><p>Operator: {{shift.operator_name}}</p><p>Opened: {{format shift.opened_at "YYYY-MM-DD HH:mm"}}</p><p>Closed: {{format shift.closed_at "YYYY-MM-DD HH:mm"}}</p><p>Expected: {{money shift.expected_cash}}</p><p>Counted: {{money shift.closing_amount}}</p><p>Variance: {{money shift.variance}}</p>','body{font-family:sans-serif;padding:24px}','a4'),
  ('expense_report','Expense Report','Default expense report','<h1>Expenses — {{tenant.name}}</h1><table>{{#each expenses}}<tr><td>{{category}}</td><td>{{money amount}}</td></tr>{{/each}}</table>','body{font-family:sans-serif;padding:24px}table{width:100%}','a4'),
  ('monthly_pnl','Monthly P&L','Default monthly P&L','<h1>Monthly P&L — {{period.month}}/{{period.year}}</h1><p>Revenue: {{money pnl.total_revenue}}</p><p>Expenses: {{money pnl.total_expenses}}</p><p><strong>Net: {{money pnl.net_profit}}</strong></p>','body{font-family:sans-serif;padding:24px}','a4'),
  ('welcome_letter','Welcome Letter','Default welcome letter','<p>Dear {{customer.full_name}},</p><p>Welcome to {{tenant.name}}!</p><p>—{{tenant.name}} Team</p>','body{font-family:serif;padding:32px;font-size:14px;line-height:1.6}','a4'),
  ('overdue_notice','Overdue Notice','Default overdue notice','<h2>Overdue Notice</h2><p>Dear {{customer.full_name}},</p><p>You have an outstanding balance of {{money customer.balance}}.</p>','body{font-family:serif;padding:32px}','a4'),
  ('suspension_notice','Suspension Notice','Default suspension notice','<h2>Account Suspension</h2><p>Dear {{customer.full_name}},</p><p>Your access has been suspended.</p>','body{font-family:serif;padding:32px}','a4')
) AS s(k,n,d,h,c,p)
WHERE NOT EXISTS (SELECT 1 FROM public.document_templates WHERE tenant_id IS NULL AND kind = s.k::public.document_kind);
