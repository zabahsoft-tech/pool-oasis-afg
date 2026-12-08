ALTER TABLE public.money_movements DROP CONSTRAINT IF EXISTS money_movements_kind_check;
ALTER TABLE public.money_movements ADD CONSTRAINT money_movements_kind_check CHECK (kind IN ('opening','transfer_in','transfer_out','fee','adjustment','payout','payout_reversal','reversal','sale_in','sale_void','expense_out','expense_reversal'));
ALTER TABLE public.money_accounts ADD COLUMN IF NOT EXISTS is_default_cash boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS is_default_bank boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS money_movements_ref ON public.money_movements(ref_id, kind);
CREATE INDEX IF NOT EXISTS money_movements_acc_date ON public.money_movements(account_id, occurred_on, created_at);

UPDATE public.money_accounts a SET is_default_cash=true WHERE a.id IN (SELECT DISTINCT ON (tenant_id) id FROM public.money_accounts WHERE kind='cash' AND NOT archived ORDER BY tenant_id, created_at);

CREATE OR REPLACE FUNCTION partner_private.money_default_account(_tid uuid,_method text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE aid uuid; BEGIN
IF _method IS DISTINCT FROM 'cash' THEN SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=_tid AND is_default_bank AND NOT archived LIMIT 1; IF aid IS NOT NULL THEN RETURN aid; END IF; END IF;
SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=_tid AND is_default_cash AND NOT archived LIMIT 1; IF aid IS NOT NULL THEN RETURN aid; END IF;
SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=_tid AND kind='cash' AND NOT archived ORDER BY created_at LIMIT 1;
IF aid IS NULL THEN INSERT INTO public.money_accounts(tenant_id,name,kind,is_default_cash) VALUES(_tid,'Cash on hand','cash',true) RETURNING id INTO aid; ELSE UPDATE public.money_accounts SET is_default_cash=true WHERE id=aid; END IF;
RETURN aid; END $$;
REVOKE ALL ON FUNCTION partner_private.money_default_account(uuid,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.money_post_sale() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE m record; BEGIN
IF TG_OP='INSERT' AND NEW.status='completed' AND NEW.total<>0 THEN
 INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on) VALUES(NEW.tenant_id,partner_private.money_default_account(NEW.tenant_id,NEW.payment_method::text),NEW.total,'sale_in',NEW.id,'Sale',(NEW.created_at AT TIME ZONE 'UTC')::date);
ELSIF TG_OP='UPDATE' AND OLD.status='completed' AND NEW.status='voided' THEN
 FOR m IN SELECT account_id, sum(amount) amt FROM public.money_movements WHERE ref_id=NEW.id AND kind IN ('sale_in','sale_void') GROUP BY account_id HAVING sum(amount)<>0 LOOP
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note) VALUES(NEW.tenant_id,m.account_id,-m.amt,'sale_void',NEW.id,'Sale voided');
 END LOOP;
END IF; RETURN NEW; END $$;
DROP TRIGGER IF EXISTS money_post_sale ON public.sales;
CREATE TRIGGER money_post_sale AFTER INSERT OR UPDATE OF status ON public.sales FOR EACH ROW EXECUTE FUNCTION public.money_post_sale();

CREATE OR REPLACE FUNCTION public.money_post_expense() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE m record; BEGIN
IF TG_OP IN ('UPDATE','DELETE') THEN
 FOR m IN SELECT account_id, sum(amount) amt FROM public.money_movements WHERE ref_id=OLD.id AND kind IN ('expense_out','expense_reversal') GROUP BY account_id HAVING sum(amount)<>0 LOOP
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note) VALUES(OLD.tenant_id,m.account_id,-m.amt,'expense_reversal',OLD.id,CASE WHEN TG_OP='DELETE' THEN 'Expense removed' ELSE 'Expense changed' END);
 END LOOP;
END IF;
IF TG_OP IN ('INSERT','UPDATE') AND NEW.amount<>0 THEN
 INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on) VALUES(NEW.tenant_id,partner_private.money_default_account(NEW.tenant_id,NEW.payment_method::text),-NEW.amount,'expense_out',NEW.id,left(coalesce(NEW.vendor,NEW.category::text),120),(NEW.paid_at AT TIME ZONE 'UTC')::date);
END IF;
RETURN coalesce(NEW,OLD); END $$;
DROP TRIGGER IF EXISTS money_post_expense ON public.expenses;
CREATE TRIGGER money_post_expense AFTER INSERT OR DELETE OR UPDATE OF amount, payment_method ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.money_post_expense();
REVOKE ALL ON FUNCTION public.money_post_sale(), public.money_post_expense() FROM PUBLIC, anon, authenticated;

-- backfill
INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on,created_at)
SELECT s.tenant_id,partner_private.money_default_account(s.tenant_id,s.payment_method::text),s.total,'sale_in',s.id,'Sale',(s.created_at AT TIME ZONE 'UTC')::date,s.created_at FROM public.sales s
WHERE s.total<>0 AND NOT EXISTS(SELECT 1 FROM public.money_movements x WHERE x.ref_id=s.id AND x.kind='sale_in');
INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on,created_at)
SELECT m.tenant_id,m.account_id,-m.amount,'sale_void',m.ref_id,'Sale voided',(s.updated_at AT TIME ZONE 'UTC')::date,s.updated_at FROM public.money_movements m JOIN public.sales s ON s.id=m.ref_id
WHERE m.kind='sale_in' AND s.status='voided' AND NOT EXISTS(SELECT 1 FROM public.money_movements x WHERE x.ref_id=s.id AND x.kind='sale_void');
INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on,created_at)
SELECT e.tenant_id,partner_private.money_default_account(e.tenant_id,e.payment_method::text),-e.amount,'expense_out',e.id,left(coalesce(e.vendor,e.category::text),120),(e.paid_at AT TIME ZONE 'UTC')::date,e.paid_at FROM public.expenses e
WHERE e.amount<>0 AND NOT EXISTS(SELECT 1 FROM public.money_movements x WHERE x.ref_id=e.id AND x.kind='expense_out');

CREATE OR REPLACE FUNCTION partner_private.money_ledger(_account uuid,_from date,_to date,_group text,_limit int,_offset int) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=public.current_tenant_id(); aid uuid:=_account; kinds text[]; r jsonb; BEGIN
IF tid IS NULL OR auth.uid() IS NULL OR NOT public.can_view_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
IF aid IS NULL THEN SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=tid AND is_default_cash LIMIT 1; END IF;
IF aid IS NULL OR NOT EXISTS(SELECT 1 FROM public.money_accounts WHERE id=aid AND tenant_id=tid) THEN RETURN jsonb_build_object('account_id',null,'rows','[]'::jsonb,'opening',0,'total_in',0,'total_out',0,'closing',0,'count',0); END IF;
kinds:=CASE _group WHEN 'income' THEN ARRAY['sale_in','sale_void'] WHEN 'expense' THEN ARRAY['expense_out','expense_reversal'] WHEN 'withdrawal' THEN ARRAY['payout','payout_reversal'] WHEN 'transfer' THEN ARRAY['transfer_in','transfer_out','fee'] WHEN 'adjustment' THEN ARRAY['opening','adjustment','reversal'] ELSE NULL END;
WITH all_m AS (SELECT m.*, sum(m.amount) OVER (ORDER BY m.occurred_on, m.created_at, m.id) running FROM public.money_movements m WHERE m.account_id=aid),
 per AS (SELECT * FROM all_m WHERE (_from IS NULL OR occurred_on>=_from) AND (_to IS NULL OR occurred_on<=_to)),
 f AS (SELECT * FROM per WHERE kinds IS NULL OR kind=ANY(kinds))
SELECT jsonb_build_object('account_id',aid,
 'opening',coalesce((SELECT sum(amount) FROM all_m WHERE _from IS NOT NULL AND occurred_on<_from),0),
 'closing',coalesce((SELECT sum(amount) FROM all_m WHERE _to IS NULL OR occurred_on<=_to),0),
 'total_in',coalesce((SELECT sum(amount) FROM per WHERE amount>0),0),
 'total_out',coalesce((SELECT -sum(amount) FROM per WHERE amount<0),0),
 'by_kind',coalesce((SELECT jsonb_object_agg(kind,s) FROM (SELECT kind,sum(amount) s FROM per GROUP BY kind) q),'{}'::jsonb),
 'count',(SELECT count(*) FROM f),
 'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('id',x.id,'kind',x.kind,'amount',x.amount,'note',x.note,'occurred_on',x.occurred_on,'created_at',x.created_at,'balance',x.running,'by',p.full_name,'reversed',x.reversed_at IS NOT NULL) ORDER BY x.occurred_on DESC,x.created_at DESC,x.id DESC)
   FROM (SELECT * FROM f ORDER BY occurred_on DESC,created_at DESC,id DESC LIMIT least(greatest(coalesce(_limit,50),1),200) OFFSET greatest(coalesce(_offset,0),0)) x LEFT JOIN public.profiles p ON p.id=x.created_by),'[]'::jsonb)) INTO r;
RETURN r; END $$;

CREATE OR REPLACE FUNCTION partner_private.cash_summary(_from date,_to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=public.current_tenant_id(); aid uuid; BEGIN
IF tid IS NULL OR auth.uid() IS NULL OR NOT public.can_view_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=tid AND is_default_cash LIMIT 1;
RETURN jsonb_build_object(
 'cash_on_hand',coalesce((SELECT sum(amount) FROM public.money_movements WHERE account_id=aid),0),
 'all_accounts',coalesce((SELECT sum(m.amount) FROM public.money_movements m JOIN public.money_accounts a ON a.id=m.account_id WHERE m.tenant_id=tid AND NOT a.archived),0),
 'income',coalesce((SELECT sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('sale_in','sale_void') AND occurred_on BETWEEN _from AND _to),0),
 'expenses',coalesce((SELECT -sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('expense_out','expense_reversal') AND occurred_on BETWEEN _from AND _to),0),
 'withdrawals',coalesce((SELECT -sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('payout','payout_reversal') AND occurred_on BETWEEN _from AND _to),0)); END $$;

CREATE OR REPLACE FUNCTION partner_private.set_default_bank(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); a public.money_accounts; BEGIN
IF _id IS NOT NULL THEN a:=partner_private.money_lock_account(tid,_id); IF a.kind='cash' OR a.archived THEN RAISE EXCEPTION 'money_invalid'; END IF; END IF;
UPDATE public.money_accounts SET is_default_bank=(id=_id) WHERE tenant_id=tid AND (is_default_bank OR id=_id); END $$;

CREATE OR REPLACE FUNCTION public.money_ledger(_account uuid,_from date,_to date,_group text,_limit int,_offset int) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$ SELECT partner_private.money_ledger(_account,_from,_to,_group,_limit,_offset) $$;
CREATE OR REPLACE FUNCTION public.cash_summary(_from date,_to date) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$ SELECT partner_private.cash_summary(_from,_to) $$;
CREATE OR REPLACE FUNCTION public.set_default_bank(_id uuid) RETURNS void LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.set_default_bank(_id) $$;
DO $$ DECLARE f text; BEGIN FOREACH f IN ARRAY ARRAY['money_ledger(uuid,date,date,text,integer,integer)','cash_summary(date,date)','set_default_bank(uuid)'] LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon',f); EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role',f);
 EXECUTE format('REVOKE ALL ON FUNCTION partner_private.%s FROM PUBLIC, anon',f); EXECUTE format('GRANT EXECUTE ON FUNCTION partner_private.%s TO authenticated, service_role',f); END LOOP; END $$;