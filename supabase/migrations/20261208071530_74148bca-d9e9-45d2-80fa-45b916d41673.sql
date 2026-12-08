CREATE TABLE public.money_accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id), name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120), kind text NOT NULL CHECK (kind IN ('cash','bank','sarrafi','other')), account_number text, archived boolean NOT NULL DEFAULT false, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.money_accounts TO authenticated; GRANT ALL ON public.money_accounts TO service_role;
ALTER TABLE public.money_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY money_accounts_read ON public.money_accounts FOR SELECT TO authenticated USING (tenant_id=public.current_tenant_id() AND public.can_view_accounting(tenant_id));
CREATE INDEX ON public.money_accounts(tenant_id);
CREATE TABLE public.money_movements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id), account_id uuid NOT NULL REFERENCES public.money_accounts(id), amount numeric(18,2) NOT NULL CHECK (amount<>0), kind text NOT NULL CHECK (kind IN ('opening','transfer_in','transfer_out','fee','adjustment','payout','payout_reversal','reversal')), transfer_group uuid, ref_id uuid, request_id uuid, reversal_of uuid REFERENCES public.money_movements(id), reversed_at timestamptz, note text, occurred_on date NOT NULL DEFAULT CURRENT_DATE, created_by uuid, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.money_movements TO authenticated; GRANT ALL ON public.money_movements TO service_role;
ALTER TABLE public.money_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY money_movements_read ON public.money_movements FOR SELECT TO authenticated USING (tenant_id=public.current_tenant_id() AND public.can_view_accounting(tenant_id));
CREATE INDEX ON public.money_movements(tenant_id,account_id,created_at);
CREATE UNIQUE INDEX money_movements_request ON public.money_movements(tenant_id,request_id,account_id) WHERE request_id IS NOT NULL;
CREATE TRIGGER money_accounts_touch BEFORE UPDATE ON public.money_accounts FOR EACH ROW EXECUTE FUNCTION public.partner_touch();
ALTER TABLE public.partner_payouts ADD COLUMN account_id uuid REFERENCES public.money_accounts(id);
ALTER TABLE public.partner_distributions ADD COLUMN period_kind text NOT NULL DEFAULT 'range' CHECK (period_kind IN ('range','month'));

CREATE FUNCTION public.partner_month_lock() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'partner_month_locked'; END $$;
CREATE TRIGGER partner_distributions_lock BEFORE UPDATE OR DELETE ON public.partner_distributions FOR EACH ROW EXECUTE FUNCTION public.partner_month_lock();
CREATE TRIGGER partner_shares_lock BEFORE UPDATE OR DELETE ON public.partner_distribution_shares FOR EACH ROW EXECUTE FUNCTION public.partner_month_lock();

CREATE FUNCTION partner_private.money_balance(_account uuid) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce(sum(amount),0) FROM public.money_movements WHERE account_id=_account $$;
CREATE FUNCTION partner_private.money_lock_account(_tid uuid,_account uuid) RETURNS public.money_accounts LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a public.money_accounts; BEGIN SELECT * INTO a FROM public.money_accounts WHERE id=_account AND tenant_id=_tid FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'money_account_not_found'; END IF; RETURN a; END $$;

CREATE FUNCTION partner_private.money_overview() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=public.current_tenant_id(); BEGIN IF tid IS NULL OR auth.uid() IS NULL OR NOT public.can_view_accounting(tid) THEN RAISE EXCEPTION 'not_authorized'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.money_accounts WHERE tenant_id=tid) AND public.can_manage_accounting(tid) THEN INSERT INTO public.money_accounts(tenant_id,name,kind,created_by) VALUES(tid,'Cash on hand','cash',auth.uid()); END IF;
RETURN jsonb_build_object('can_manage',public.can_manage_accounting(tid),'read_only',NOT public.subscription_allows_writes(tid),'accounts',coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('balance',partner_private.money_balance(a.id)) ORDER BY a.archived,a.created_at) FROM public.money_accounts a WHERE a.tenant_id=tid),'[]'::jsonb)); END $$;

CREATE FUNCTION partner_private.create_money_account(_name text,_kind text,_number text,_opening numeric,_request_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); aid uuid; BEGIN SELECT account_id INTO aid FROM public.money_movements WHERE tenant_id=tid AND request_id=_request_id LIMIT 1; IF FOUND THEN RETURN aid; END IF;
IF length(trim(coalesce(_name,''))) NOT BETWEEN 1 AND 120 OR _kind NOT IN ('cash','bank','sarrafi','other') OR _opening IS NULL OR _opening<0 OR _opening>99999999999999 THEN RAISE EXCEPTION 'money_invalid'; END IF;
INSERT INTO public.money_accounts(tenant_id,name,kind,account_number,created_by) VALUES(tid,trim(_name),_kind,nullif(trim(coalesce(_number,'')),''),auth.uid()) RETURNING id INTO aid;
IF _opening>0 THEN INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,request_id,note,created_by) VALUES(tid,aid,round(_opening,2),'opening',_request_id,'Opening balance',auth.uid()); END IF;
INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(tid,auth.uid(),'money_account_created','accounts',jsonb_build_object('id',aid,'name',_name,'kind',_kind,'opening',_opening)); RETURN aid; END $$;

CREATE FUNCTION partner_private.update_money_account(_id uuid,_name text,_number text,_archived boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); a public.money_accounts; BEGIN a:=partner_private.money_lock_account(tid,_id); IF length(trim(coalesce(_name,''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'money_invalid'; END IF; IF _archived AND partner_private.money_balance(_id)<>0 THEN RAISE EXCEPTION 'money_archive_nonzero'; END IF;
UPDATE public.money_accounts SET name=trim(_name),account_number=nullif(trim(coalesce(_number,'')),''),archived=coalesce(_archived,false) WHERE id=_id; INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(tid,auth.uid(),'money_account_updated','accounts',jsonb_build_object('id',_id,'name',_name,'archived',_archived)); END $$;

CREATE FUNCTION partner_private.transfer_funds(_from uuid,_to uuid,_amount numeric,_fee numeric,_on date,_note text,_request_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); g uuid; a public.money_accounts; b public.money_accounts; BEGIN SELECT transfer_group INTO g FROM public.money_movements WHERE tenant_id=tid AND request_id=_request_id LIMIT 1; IF FOUND THEN RETURN g; END IF;
IF _from=_to OR _amount IS NULL OR _amount<=0 OR round(_amount,2)<>_amount OR coalesce(_fee,0)<0 OR round(coalesce(_fee,0),2)<>coalesce(_fee,0) OR _on IS NULL OR _on>CURRENT_DATE THEN RAISE EXCEPTION 'money_invalid'; END IF;
IF _from<_to THEN a:=partner_private.money_lock_account(tid,_from); b:=partner_private.money_lock_account(tid,_to); ELSE b:=partner_private.money_lock_account(tid,_to); a:=partner_private.money_lock_account(tid,_from); END IF;
IF a.archived OR b.archived THEN RAISE EXCEPTION 'money_account_archived'; END IF;
IF partner_private.money_balance(_from)<_amount+coalesce(_fee,0) THEN RAISE EXCEPTION 'money_insufficient'; END IF;
g:=gen_random_uuid();
INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,transfer_group,request_id,note,occurred_on,created_by) VALUES(tid,_from,-_amount,'transfer_out',g,_request_id,_note,_on,auth.uid()),(tid,_to,_amount,'transfer_in',g,_request_id,_note,_on,auth.uid());
IF coalesce(_fee,0)>0 THEN INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,transfer_group,note,occurred_on,created_by) VALUES(tid,_from,-_fee,'fee',g,_note,_on,auth.uid()); END IF;
INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(tid,auth.uid(),'money_transfer','accounts',jsonb_build_object('group',g,'from',_from,'to',_to,'amount',_amount,'fee',_fee)); RETURN g; END $$;

CREATE FUNCTION partner_private.adjust_account(_account uuid,_amount numeric,_on date,_reason text,_request_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); a public.money_accounts; mid uuid; BEGIN SELECT id INTO mid FROM public.money_movements WHERE tenant_id=tid AND request_id=_request_id LIMIT 1; IF FOUND THEN RETURN mid; END IF;
IF _amount IS NULL OR _amount=0 OR round(_amount,2)<>_amount OR abs(_amount)>99999999999999 OR _on IS NULL OR _on>CURRENT_DATE THEN RAISE EXCEPTION 'money_invalid'; END IF; IF length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'money_reason_required'; END IF;
a:=partner_private.money_lock_account(tid,_account); IF a.archived THEN RAISE EXCEPTION 'money_account_archived'; END IF; IF partner_private.money_balance(_account)+_amount<0 THEN RAISE EXCEPTION 'money_insufficient'; END IF;
INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,request_id,note,occurred_on,created_by) VALUES(tid,_account,_amount,'adjustment',_request_id,trim(_reason),_on,auth.uid()) RETURNING id INTO mid;
INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(tid,auth.uid(),'money_adjustment','accounts',jsonb_build_object('id',mid,'account',_account,'amount',_amount,'reason',_reason)); RETURN mid; END $$;

CREATE FUNCTION partner_private.reverse_movement(_id uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); m public.money_movements; r record; BEGIN IF length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'money_reason_required'; END IF;
SELECT * INTO m FROM public.money_movements WHERE id=_id AND tenant_id=tid; IF NOT FOUND OR m.reversed_at IS NOT NULL OR m.kind IN ('reversal','payout','payout_reversal') THEN RAISE EXCEPTION 'money_cannot_reverse'; END IF;
PERFORM 1 FROM public.money_accounts WHERE tenant_id=tid AND id IN (SELECT account_id FROM public.money_movements WHERE id=_id OR (m.transfer_group IS NOT NULL AND transfer_group=m.transfer_group)) ORDER BY id FOR UPDATE;
FOR r IN SELECT * FROM public.money_movements WHERE tenant_id=tid AND reversed_at IS NULL AND (id=_id OR (m.transfer_group IS NOT NULL AND transfer_group=m.transfer_group)) LOOP
 INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,transfer_group,reversal_of,note,created_by) VALUES(tid,r.account_id,-r.amount,'reversal',r.transfer_group,r.id,trim(_reason),auth.uid());
 UPDATE public.money_movements SET reversed_at=now() WHERE id=r.id; END LOOP;
IF EXISTS(SELECT 1 FROM public.money_accounts a WHERE a.tenant_id=tid AND partner_private.money_balance(a.id)<0) THEN RAISE EXCEPTION 'money_insufficient'; END IF;
INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(tid,auth.uid(),'money_reversed','accounts',jsonb_build_object('id',_id,'reason',_reason)); END $$;

CREATE FUNCTION partner_private.record_account_payout(_partner_id uuid,_amount numeric,_account uuid,_reference text,_notes text,_request_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); a public.money_accounts; pid uuid; BEGIN SELECT id INTO pid FROM public.partner_payouts WHERE request_id=_request_id AND tenant_id=tid; IF FOUND THEN RETURN pid; END IF;
a:=partner_private.money_lock_account(tid,_account); IF a.archived THEN RAISE EXCEPTION 'money_account_archived'; END IF; IF _amount IS NULL OR partner_private.money_balance(_account)<_amount THEN RAISE EXCEPTION 'money_insufficient'; END IF;
pid:=partner_private.record_partner_payout(_partner_id,_amount,CASE WHEN a.kind='cash' THEN 'business_cash' ELSE 'bank' END,coalesce(nullif(trim(coalesce(_reference,'')),''),a.name),_notes,_request_id);
UPDATE public.partner_payouts SET account_id=_account WHERE id=pid;
INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,request_id,note,created_by) VALUES(tid,_account,-_amount,'payout',pid,_request_id,_notes,auth.uid()); RETURN pid; END $$;

CREATE OR REPLACE FUNCTION partner_private.reverse_partner_payout(_id uuid, _reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); p public.partner_payouts; BEGIN IF length(trim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'partner_reason_required'; END IF;
SELECT * INTO p FROM public.partner_payouts WHERE id=_id AND tenant_id=tid AND reversed_at IS NULL FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'partner_payout_not_found'; END IF;
UPDATE public.partner_payouts SET reversed_at=now(),reversed_by=auth.uid(),reversal_reason=trim(_reason) WHERE id=_id;
IF p.account_id IS NOT NULL THEN PERFORM partner_private.money_lock_account(tid,p.account_id); INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,created_by) VALUES(tid,p.account_id,p.amount,'payout_reversal',_id,trim(_reason),auth.uid()); END IF;
INSERT INTO public.audit_logs(tenant_id,user_id,action,module,details) VALUES(tid,auth.uid(),'partner_payout_reversed','partners',jsonb_build_object('id',_id,'reason',_reason)); END $$;

CREATE FUNCTION partner_private.month_bounds(_tid uuid,_year int,_month int) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE ms date; me date; last_end date; s date; BEGIN IF _year IS NULL OR _month IS NULL OR _month<1 OR _month>12 OR _year<2000 OR _year>2200 THEN RAISE EXCEPTION 'partner_invalid_period'; END IF;
ms:=make_date(_year,_month,1); me:=(ms+interval '1 month')::date-1; IF me>=CURRENT_DATE THEN RAISE EXCEPTION 'partner_month_not_ended'; END IF;
SELECT max(period_end) INTO last_end FROM public.partner_distributions WHERE tenant_id=_tid;
IF last_end IS NULL THEN s:=ms; ELSE IF last_end>=me THEN RAISE EXCEPTION 'partner_month_declared'; END IF; IF ms>last_end+1 THEN RAISE EXCEPTION 'partner_period_sequence'; END IF; s:=last_end+1; END IF;
RETURN jsonb_build_object('start',s,'end',me); END $$;

CREATE FUNCTION partner_private.preview_monthly_distribution(_year int,_month int,_provision numeric,_reserve numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(); b jsonb; BEGIN b:=partner_private.month_bounds(tid,_year,_month); RETURN partner_private.preview_partner_distribution((b->>'start')::date,(b->>'end')::date,_provision,_reserve); END $$;

CREATE FUNCTION partner_private.declare_monthly_distribution(_year int,_month int,_provision numeric,_reserve numeric,_expected jsonb,_request_id uuid,_notes text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(true); b jsonb; did uuid; BEGIN SELECT id INTO did FROM public.partner_distributions WHERE request_id=_request_id AND tenant_id=tid; IF FOUND THEN RETURN did; END IF;
b:=partner_private.month_bounds(tid,_year,_month);
ALTER TABLE public.partner_distributions DISABLE TRIGGER partner_distributions_lock;
did:=partner_private.declare_partner_distribution((b->>'start')::date,(b->>'end')::date,_provision,_reserve,_expected,_request_id,_notes);
UPDATE public.partner_distributions SET period_kind='month' WHERE id=did;
ALTER TABLE public.partner_distributions ENABLE TRIGGER partner_distributions_lock;
RETURN did; END $$;

CREATE FUNCTION partner_private.month_money_breakdown(_start date,_end date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE tid uuid:=partner_private.partner_require_manager(); s timestamptz:=_start::timestamp AT TIME ZONE 'UTC'; e timestamptz:=(_end+1)::timestamp AT TIME ZONE 'UTC'; BEGIN
RETURN jsonb_build_object(
 'income',coalesce((SELECT jsonb_object_agg(k,v) FROM (SELECT i.kind::text k,sum(i.line_total) v FROM public.sale_items i JOIN public.sales x ON x.id=i.sale_id WHERE x.tenant_id=tid AND x.status='completed' AND x.created_at>=s AND x.created_at<e GROUP BY 1) q),'{}'::jsonb),
 'discounts',coalesce((SELECT sum(discount) FROM public.sales WHERE tenant_id=tid AND status='completed' AND created_at>=s AND created_at<e),0),
 'by_method',coalesce((SELECT jsonb_object_agg(k,v) FROM (SELECT payment_method::text k,sum(total) v FROM public.sales WHERE tenant_id=tid AND status='completed' AND created_at>=s AND created_at<e GROUP BY 1) q),'{}'::jsonb),
 'costs',coalesce((SELECT jsonb_object_agg(k,v) FROM (SELECT category::text k,sum(amount) v FROM public.expenses WHERE tenant_id=tid AND paid_at>=s AND paid_at<e GROUP BY 1) q),'{}'::jsonb)); END $$;

CREATE FUNCTION public.money_overview() RETURNS jsonb LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.money_overview() $$;
CREATE FUNCTION public.create_money_account(_name text,_kind text,_number text,_opening numeric,_request_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.create_money_account(_name,_kind,_number,_opening,_request_id) $$;
CREATE FUNCTION public.update_money_account(_id uuid,_name text,_number text,_archived boolean) RETURNS void LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.update_money_account(_id,_name,_number,_archived) $$;
CREATE FUNCTION public.transfer_funds(_from uuid,_to uuid,_amount numeric,_fee numeric,_on date,_note text,_request_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.transfer_funds(_from,_to,_amount,_fee,_on,_note,_request_id) $$;
CREATE FUNCTION public.adjust_account(_account uuid,_amount numeric,_on date,_reason text,_request_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.adjust_account(_account,_amount,_on,_reason,_request_id) $$;
CREATE FUNCTION public.reverse_movement(_id uuid,_reason text) RETURNS void LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.reverse_movement(_id,_reason) $$;
CREATE FUNCTION public.record_account_payout(_partner_id uuid,_amount numeric,_account uuid,_reference text,_notes text,_request_id uuid) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.record_account_payout(_partner_id,_amount,_account,_reference,_notes,_request_id) $$;
CREATE FUNCTION public.preview_monthly_distribution(_year int,_month int,_provision numeric,_reserve numeric) RETURNS jsonb LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.preview_monthly_distribution(_year,_month,_provision,_reserve) $$;
CREATE FUNCTION public.declare_monthly_distribution(_year int,_month int,_provision numeric,_reserve numeric,_expected jsonb,_request_id uuid,_notes text) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.declare_monthly_distribution(_year,_month,_provision,_reserve,_expected,_request_id,_notes) $$;
CREATE FUNCTION public.month_money_breakdown(_start date,_end date) RETURNS jsonb LANGUAGE sql SET search_path=public AS $$ SELECT partner_private.month_money_breakdown(_start,_end) $$;

DO $$ DECLARE f text; BEGIN FOREACH f IN ARRAY ARRAY['money_overview()','create_money_account(text,text,text,numeric,uuid)','update_money_account(uuid,text,text,boolean)','transfer_funds(uuid,uuid,numeric,numeric,date,text,uuid)','adjust_account(uuid,numeric,date,text,uuid)','reverse_movement(uuid,text)','record_account_payout(uuid,numeric,uuid,text,text,uuid)','preview_monthly_distribution(integer,integer,numeric,numeric)','declare_monthly_distribution(integer,integer,numeric,numeric,jsonb,uuid,text)','month_money_breakdown(date,date)'] LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon',f); EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role',f);
 EXECUTE format('REVOKE ALL ON FUNCTION partner_private.%s FROM PUBLIC, anon',f); EXECUTE format('GRANT EXECUTE ON FUNCTION partner_private.%s TO authenticated, service_role',f); END LOOP;
 REVOKE ALL ON FUNCTION partner_private.money_balance(uuid), partner_private.money_lock_account(uuid,uuid), partner_private.month_bounds(uuid,integer,integer) FROM PUBLIC, anon, authenticated;
 REVOKE EXECUTE ON FUNCTION public.declare_partner_distribution(date,date,numeric,numeric,jsonb,uuid,text) FROM authenticated;
 REVOKE EXECUTE ON FUNCTION public.record_partner_payout(uuid,numeric,text,text,text,uuid) FROM authenticated;
END $$;