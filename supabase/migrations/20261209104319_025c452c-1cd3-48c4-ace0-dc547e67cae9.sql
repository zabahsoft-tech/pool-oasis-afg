ALTER TABLE public.money_accounts ADD COLUMN IF NOT EXISTS is_pos_drawer boolean NOT NULL DEFAULT false;
ALTER TABLE public.money_movements DROP CONSTRAINT IF EXISTS money_movements_kind_check;
ALTER TABLE public.money_movements ADD CONSTRAINT money_movements_kind_check CHECK (kind = ANY (ARRAY['opening','transfer_in','transfer_out','fee','adjustment','payout','payout_reversal','reversal','sale_in','sale_void','expense_out','expense_reversal','supplier_payment','shift_variance']));

CREATE OR REPLACE FUNCTION partner_private.money_drawer_account(_tid uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE aid uuid; BEGIN
PERFORM partner_private.money_default_account(_tid,'cash');
SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=_tid AND is_pos_drawer LIMIT 1;
IF aid IS NULL THEN INSERT INTO public.money_accounts(tenant_id,name,kind,is_pos_drawer) VALUES(_tid,'POS drawer','cash',true) RETURNING id INTO aid; END IF;
RETURN aid; END $$;

CREATE OR REPLACE FUNCTION public.money_post_sale() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE m record; aid uuid; BEGIN
IF TG_OP='INSERT' AND NEW.status='completed' AND NEW.total<>0 THEN
 IF NEW.payment_method::text='cash' AND NEW.cashbox_session_id IS NOT NULL THEN aid:=partner_private.money_drawer_account(NEW.tenant_id);
 ELSE aid:=partner_private.money_default_account(NEW.tenant_id,NEW.payment_method::text); END IF;
 INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on) VALUES(NEW.tenant_id,aid,NEW.total,'sale_in',NEW.id,'Sale',(NEW.created_at AT TIME ZONE 'UTC')::date);
ELSIF TG_OP='UPDATE' AND OLD.status='completed' AND NEW.status='voided' THEN
 FOR m IN SELECT account_id, sum(amount) amt FROM public.money_movements WHERE ref_id=NEW.id AND kind IN ('sale_in','sale_void') GROUP BY account_id HAVING sum(amount)<>0 LOOP
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note) VALUES(NEW.tenant_id,m.account_id,-m.amt,'sale_void',NEW.id,'Sale voided');
 END LOOP;
END IF; RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.money_post_expense() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE m record; aid uuid; BEGIN
IF TG_OP IN ('UPDATE','DELETE') THEN
 FOR m IN SELECT account_id, sum(amount) amt FROM public.money_movements WHERE ref_id=OLD.id AND kind IN ('expense_out','expense_reversal') GROUP BY account_id HAVING sum(amount)<>0 LOOP
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note) VALUES(OLD.tenant_id,m.account_id,-m.amt,'expense_reversal',OLD.id,CASE WHEN TG_OP='DELETE' THEN 'Expense removed' ELSE 'Expense changed' END);
 END LOOP;
END IF;
IF TG_OP IN ('INSERT','UPDATE') AND NEW.amount<>0 THEN
 IF NEW.payment_method::text='cash' AND NEW.cashbox_session_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.cashbox_sessions s WHERE s.id=NEW.cashbox_session_id AND s.status='open') THEN aid:=partner_private.money_drawer_account(NEW.tenant_id);
 ELSE aid:=partner_private.money_default_account(NEW.tenant_id,NEW.payment_method::text); END IF;
 INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on) VALUES(NEW.tenant_id,aid,-NEW.amount,'expense_out',NEW.id,left(coalesce(NEW.vendor,NEW.category::text),120),(NEW.paid_at AT TIME ZONE 'UTC')::date);
END IF;
RETURN coalesce(NEW,OLD); END $$;

CREATE OR REPLACE FUNCTION public.close_shift(_session_id uuid, _closing_amount integer) RETURNS cashbox_sessions LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE row public.cashbox_sessions; cash_sales integer; cash_expenses integer; expected integer; counted integer; deposit integer; drawer uuid; main uuid; g uuid:=gen_random_uuid(); d date;
BEGIN
 IF NOT public.can_manage_accounting() THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT * INTO row FROM public.cashbox_sessions WHERE id=_session_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'session_not_found'; END IF;
 IF row.tenant_id IS DISTINCT FROM public.current_tenant_id() THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF row.status<>'open' THEN RAISE EXCEPTION 'session_not_open'; END IF;
 IF row.operator_id<>auth.uid() AND NOT public.has_tenant_role('tenant_admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT coalesce(sum(total),0) INTO cash_sales FROM public.sales WHERE cashbox_session_id=_session_id AND status='completed' AND payment_method='cash';
 SELECT coalesce(sum(amount),0) INTO cash_expenses FROM public.expenses WHERE cashbox_session_id=_session_id AND payment_method='cash';
 expected:=row.opening_float+cash_sales-cash_expenses;
 counted:=coalesce(_closing_amount,0);
 IF counted<0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
 UPDATE public.cashbox_sessions SET status='closed',closed_at=now(),closing_amount=counted,expected_cash=expected,variance=counted-expected WHERE id=_session_id RETURNING * INTO row;
 drawer:=partner_private.money_drawer_account(row.tenant_id);
 main:=partner_private.money_default_account(row.tenant_id,'cash');
 d:=(now() AT TIME ZONE 'UTC')::date;
 deposit:=counted-row.opening_float;
 IF deposit<>0 THEN
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,transfer_group,ref_id,note,occurred_on,created_by) VALUES
   (row.tenant_id,drawer,-deposit,'transfer_out',g,row.id,'Shift deposit',d,auth.uid()),
   (row.tenant_id,main,deposit,'transfer_in',g,row.id,'Shift deposit',d,auth.uid());
 END IF;
 IF row.variance<>0 THEN
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on,created_by) VALUES
   (row.tenant_id,drawer,row.variance,'shift_variance',row.id,CASE WHEN row.variance<0 THEN 'Shift cash shortage' ELSE 'Shift cash overage' END,d,auth.uid());
 END IF;
 RETURN row;
END $$;

CREATE OR REPLACE FUNCTION partner_private.cash_summary(_from date, _to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE tid uuid:=public.current_tenant_id(); aid uuid; BEGIN
IF tid IS NULL OR auth.uid() IS NULL OR NOT public.can_view_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
SELECT id INTO aid FROM public.money_accounts WHERE tenant_id=tid AND is_default_cash LIMIT 1;
RETURN jsonb_build_object(
 'cash_on_hand',coalesce((SELECT sum(amount) FROM public.money_movements WHERE account_id=aid),0),
 'pos_drawer',coalesce((SELECT sum(m.amount) FROM public.money_movements m JOIN public.money_accounts a ON a.id=m.account_id WHERE a.tenant_id=tid AND a.is_pos_drawer),0),
 'all_accounts',coalesce((SELECT sum(m.amount) FROM public.money_movements m JOIN public.money_accounts a ON a.id=m.account_id WHERE m.tenant_id=tid AND NOT a.archived),0),
 'income',coalesce((SELECT sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('sale_in','sale_void') AND occurred_on BETWEEN _from AND _to),0),
 'expenses',coalesce((SELECT -sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('expense_out','expense_reversal','supplier_payment') AND occurred_on BETWEEN _from AND _to),0),
 'shift_variance',coalesce((SELECT sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind='shift_variance' AND occurred_on BETWEEN _from AND _to),0),
 'withdrawals',coalesce((SELECT -sum(amount) FROM public.money_movements WHERE tenant_id=tid AND kind IN ('payout','payout_reversal') AND occurred_on BETWEEN _from AND _to),0)); END $$;