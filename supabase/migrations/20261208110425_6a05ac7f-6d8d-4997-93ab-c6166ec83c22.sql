CREATE TABLE public.supplier_purchases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id), supplier_id uuid NOT NULL REFERENCES public.suppliers(id), reference text, note text, purchased_on date NOT NULL DEFAULT CURRENT_DATE, total numeric(18,2) NOT NULL DEFAULT 0, request_id uuid, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.supplier_purchases TO authenticated; GRANT ALL ON public.supplier_purchases TO service_role;
ALTER TABLE public.supplier_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY supplier_purchases_read ON public.supplier_purchases FOR SELECT TO authenticated USING (tenant_id=public.current_tenant_id() AND public.can_manage_accounting(tenant_id));
CREATE UNIQUE INDEX supplier_purchases_request ON public.supplier_purchases(tenant_id,request_id) WHERE request_id IS NOT NULL;
CREATE INDEX ON public.supplier_purchases(tenant_id,supplier_id);

CREATE TABLE public.supplier_purchase_items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id), purchase_id uuid NOT NULL REFERENCES public.supplier_purchases(id), product_id uuid NOT NULL REFERENCES public.products(id), qty numeric NOT NULL CHECK (qty>0), unit_cost numeric(18,2) NOT NULL CHECK (unit_cost>=0), line_total numeric(18,2) NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.supplier_purchase_items TO authenticated; GRANT ALL ON public.supplier_purchase_items TO service_role;
ALTER TABLE public.supplier_purchase_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY supplier_purchase_items_read ON public.supplier_purchase_items FOR SELECT TO authenticated USING (tenant_id=public.current_tenant_id() AND public.can_manage_accounting(tenant_id));
CREATE INDEX ON public.supplier_purchase_items(purchase_id);

CREATE TABLE public.supplier_payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id), supplier_id uuid NOT NULL REFERENCES public.suppliers(id), purchase_id uuid REFERENCES public.supplier_purchases(id), amount numeric(18,2) NOT NULL CHECK (amount>0), payment_method text NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash','card','bank','other')), account_id uuid REFERENCES public.money_accounts(id), note text, paid_on date NOT NULL DEFAULT CURRENT_DATE, request_id uuid, created_by uuid, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.supplier_payments TO authenticated; GRANT ALL ON public.supplier_payments TO service_role;
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY supplier_payments_read ON public.supplier_payments FOR SELECT TO authenticated USING (tenant_id=public.current_tenant_id() AND public.can_manage_accounting(tenant_id));
CREATE UNIQUE INDEX supplier_payments_request ON public.supplier_payments(tenant_id,request_id) WHERE request_id IS NOT NULL;
CREATE INDEX ON public.supplier_payments(tenant_id,supplier_id);
CREATE TRIGGER supplier_purchases_touch BEFORE UPDATE ON public.supplier_purchases FOR EACH ROW EXECUTE FUNCTION public.partner_touch();

ALTER TABLE public.money_movements DROP CONSTRAINT IF EXISTS money_movements_kind_check;
ALTER TABLE public.money_movements ADD CONSTRAINT money_movements_kind_check CHECK (kind IN ('opening','transfer_in','transfer_out','fee','adjustment','payout','payout_reversal','reversal','sale_in','sale_void','expense_out','expense_reversal','supplier_payment'));

CREATE OR REPLACE FUNCTION partner_private.supplier_require(_supplier uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=public.current_tenant_id(); BEGIN
IF tid IS NULL OR auth.uid() IS NULL OR NOT public.can_manage_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
IF NOT public.subscription_allows_writes(tid) THEN RAISE EXCEPTION 'plan_expired_read_only'; END IF;
PERFORM 1 FROM public.suppliers WHERE id=_supplier AND tenant_id=tid FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'supplier_not_found'; END IF;
RETURN tid; END $$;

CREATE OR REPLACE FUNCTION partner_private.supplier_due(_supplier uuid) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT coalesce((SELECT sum(total) FROM public.supplier_purchases WHERE supplier_id=_supplier),0)-coalesce((SELECT sum(amount) FROM public.supplier_payments WHERE supplier_id=_supplier),0) $$;

CREATE OR REPLACE FUNCTION partner_private.pay_supplier(_supplier uuid,_purchase uuid,_amount numeric,_method text,_on date,_note text,_request_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid; pid uuid; aid uuid; BEGIN
tid:=partner_private.supplier_require(_supplier);
SELECT id INTO pid FROM public.supplier_payments WHERE tenant_id=tid AND request_id=_request_id; IF FOUND THEN RETURN pid; END IF;
IF _amount IS NULL OR _amount<=0 OR _method NOT IN ('cash','card','bank','other') THEN RAISE EXCEPTION 'supplier_invalid'; END IF;
IF round(_amount,2)>partner_private.supplier_due(_supplier) THEN RAISE EXCEPTION 'supplier_overpay'; END IF;
IF _purchase IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.supplier_purchases WHERE id=_purchase AND supplier_id=_supplier) THEN RAISE EXCEPTION 'supplier_invalid'; END IF;
aid:=partner_private.money_default_account(tid,_method);
INSERT INTO public.supplier_payments(tenant_id,supplier_id,purchase_id,amount,payment_method,account_id,note,paid_on,request_id,created_by) VALUES(tid,_supplier,_purchase,round(_amount,2),_method,aid,nullif(trim(_note),''),coalesce(_on,CURRENT_DATE),_request_id,auth.uid()) RETURNING id INTO pid;
INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on,created_by) VALUES(tid,aid,-round(_amount,2),'supplier_payment',pid,(SELECT left(name,120) FROM public.suppliers WHERE id=_supplier),coalesce(_on,CURRENT_DATE),auth.uid());
RETURN pid; END $$;

CREATE OR REPLACE FUNCTION partner_private.create_supplier_purchase(_supplier uuid,_items jsonb,_paid numeric,_method text,_on date,_reference text,_note text,_request_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid; pid uuid; it jsonb; p public.products; q numeric; c numeric; tot numeric:=0; nq numeric; BEGIN
tid:=partner_private.supplier_require(_supplier);
SELECT id INTO pid FROM public.supplier_purchases WHERE tenant_id=tid AND request_id=_request_id; IF FOUND THEN RETURN pid; END IF;
IF jsonb_typeof(_items)<>'array' OR jsonb_array_length(_items)=0 OR jsonb_array_length(_items)>100 THEN RAISE EXCEPTION 'supplier_no_items'; END IF;
INSERT INTO public.supplier_purchases(tenant_id,supplier_id,reference,note,purchased_on,request_id,created_by) VALUES(tid,_supplier,nullif(trim(_reference),''),nullif(trim(_note),''),coalesce(_on,CURRENT_DATE),_request_id,auth.uid()) RETURNING id INTO pid;
FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
 q:=(it->>'qty')::numeric; c:=round((it->>'unit_cost')::numeric,2);
 IF q IS NULL OR q<=0 OR c IS NULL OR c<0 THEN RAISE EXCEPTION 'supplier_invalid'; END IF;
 SELECT * INTO p FROM public.products WHERE id=(it->>'product_id')::uuid AND tenant_id=tid FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;
 nq:=coalesce(p.stock_qty,0)+q;
 UPDATE public.products SET stock_qty=nq, avg_cost=((coalesce(p.avg_cost,p.cost,0)*greatest(coalesce(p.stock_qty,0),0))+c*q)/NULLIF(greatest(coalesce(p.stock_qty,0),0)+q,0), cost=c WHERE id=p.id;
 INSERT INTO public.stock_movements(tenant_id,product_id,kind,qty,unit_cost,balance_after,supplier_id,reference,note,created_by) VALUES(tid,p.id,'receive',q,c,nq,_supplier,nullif(trim(_reference),''),'Purchase',auth.uid());
 INSERT INTO public.supplier_purchase_items(tenant_id,purchase_id,product_id,qty,unit_cost,line_total) VALUES(tid,pid,p.id,q,c,round(q*c,2));
 tot:=tot+round(q*c,2);
END LOOP;
UPDATE public.supplier_purchases SET total=tot WHERE id=pid;
IF coalesce(_paid,0)>tot THEN RAISE EXCEPTION 'supplier_overpay'; END IF;
IF coalesce(_paid,0)>0 THEN PERFORM partner_private.pay_supplier(_supplier,pid,_paid,_method,_on,'Paid with purchase',NULL); END IF;
RETURN pid; END $$;

CREATE OR REPLACE FUNCTION partner_private.supplier_balances() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=public.current_tenant_id(); BEGIN
IF tid IS NULL OR auth.uid() IS NULL OR NOT public.can_manage_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('supplier_id',s.id,
 'qty',coalesce((SELECT sum(i.qty) FROM public.supplier_purchase_items i JOIN public.supplier_purchases p ON p.id=i.purchase_id WHERE p.supplier_id=s.id),0),
 'purchases',(SELECT count(*) FROM public.supplier_purchases WHERE supplier_id=s.id),
 'total',coalesce((SELECT sum(total) FROM public.supplier_purchases WHERE supplier_id=s.id),0),
 'paid',coalesce((SELECT sum(amount) FROM public.supplier_payments WHERE supplier_id=s.id),0),
 'due',partner_private.supplier_due(s.id))) FROM public.suppliers s WHERE s.tenant_id=tid),'[]'::jsonb); END $$;

CREATE OR REPLACE FUNCTION public.create_supplier_purchase(_supplier uuid,_items jsonb,_paid numeric,_method text,_on date,_reference text,_note text,_request_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.create_supplier_purchase(_supplier,_items,_paid,_method,_on,_reference,_note,_request_id) $$;
CREATE OR REPLACE FUNCTION public.pay_supplier(_supplier uuid,_purchase uuid,_amount numeric,_method text,_on date,_note text,_request_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.pay_supplier(_supplier,_purchase,_amount,_method,_on,_note,_request_id) $$;
CREATE OR REPLACE FUNCTION public.supplier_balances() RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$ SELECT partner_private.supplier_balances() $$;
DO $$ DECLARE f text; BEGIN FOREACH f IN ARRAY ARRAY['create_supplier_purchase(uuid,jsonb,numeric,text,date,text,text,uuid)','pay_supplier(uuid,uuid,numeric,text,date,text,uuid)','supplier_balances()'] LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon',f); EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role',f);
 EXECUTE format('REVOKE ALL ON FUNCTION partner_private.%s FROM PUBLIC, anon',f); EXECUTE format('GRANT EXECUTE ON FUNCTION partner_private.%s TO authenticated, service_role',f); END LOOP;
 REVOKE ALL ON FUNCTION partner_private.supplier_require(uuid), partner_private.supplier_due(uuid) FROM PUBLIC, anon, authenticated; END $$;

-- cash record: supplier payments count as money out
CREATE OR REPLACE FUNCTION partner_private.cash_summary(_from date,_to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=public.current_tenant_id(); aid uuid; BEGIN
IF tid IS NULL OR auth.uid() IS NULL OR NOT public.can_view_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=tid AND is_default_cash LIMIT 1;
RETURN jsonb_build_object(
 'cash_on_hand',coalesce((SELECT sum(amount) FROM public.money_movements WHERE account_id=aid),0),
 'all_accounts',coalesce((SELECT sum(m.amount) FROM public.money_movements m JOIN public.money_accounts a ON a.id=m.account_id WHERE m.tenant_id=tid AND NOT a.archived),0),
 'income',coalesce((SELECT sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('sale_in','sale_void') AND occurred_on BETWEEN _from AND _to),0),
 'expenses',coalesce((SELECT -sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('expense_out','expense_reversal','supplier_payment') AND occurred_on BETWEEN _from AND _to),0),
 'withdrawals',coalesce((SELECT -sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('payout','payout_reversal') AND occurred_on BETWEEN _from AND _to),0)); END $$;

DO $$ DECLARE d text; BEGIN SELECT pg_get_functiondef('partner_private.money_ledger(uuid,date,date,text,integer,integer)'::regprocedure) INTO d;
d:=replace(d,'WHEN ''expense'' THEN ARRAY[''expense_out'',''expense_reversal'']','WHEN ''expense'' THEN ARRAY[''expense_out'',''expense_reversal'',''supplier_payment'']');
EXECUTE d; END $$;