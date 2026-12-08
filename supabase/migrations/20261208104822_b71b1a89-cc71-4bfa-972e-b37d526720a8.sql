DO $$
DECLARE t uuid; u uuid; c uuid; k uuid; v uuid; i uuid; r uuid; s uuid; n integer; failed boolean;
BEGIN
 SELECT ur.tenant_id,ur.user_id INTO t,u FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.role='tenant_admin' AND p.active AND public.subscription_allows_writes(ur.tenant_id) LIMIT 1;
 IF t IS NULL THEN RAISE EXCEPTION 'No writable tenant owner available for rollback rental checks'; END IF;
 BEGIN
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 PERFORM set_config('request.headers',jsonb_build_object('x-tenant-id',t)::text,true);
 INSERT INTO public.customers(tenant_id,full_name) VALUES(t,'Disposable rental verification') RETURNING id INTO c;
 INSERT INTO public.pool_keys(tenant_id,key_code) VALUES(t,'RENT-TEST-'||substr(gen_random_uuid()::text,1,8)) RETURNING id INTO k;
 INSERT INTO public.visits(tenant_id,customer_id,key_id,operator_id) VALUES(t,c,k,u) RETURNING id INTO v;
 i:=public.save_rental_item(NULL,'Disposable life jacket',2,50,true);
 r:=public.issue_equipment_rental(v,i,1);
 SELECT used_qty INTO n FROM public.rental_items WHERE id=i;
 IF n<>1 THEN RAISE EXCEPTION 'Reservation did not count one item'; END IF;
 failed:=false;
 BEGIN PERFORM public.issue_equipment_rental(v,i,2); EXCEPTION WHEN OTHERS THEN IF SQLERRM='rental_insufficient_quantity' THEN failed:=true; ELSE RAISE; END IF; END;
 IF NOT failed THEN RAISE EXCEPTION 'Over-rental was not rejected'; END IF;
 failed:=false;
 BEGIN UPDATE public.visits SET exit_time=now() WHERE id=v; EXCEPTION WHEN OTHERS THEN IF SQLERRM IN ('rental_payment_required','visit_has_unpaid_balance') THEN failed:=true; ELSE RAISE; END IF; END;
 IF NOT failed THEN RAISE EXCEPTION 'Unpaid exit was not rejected'; END IF;
 PERFORM public.return_equipment_rental(r);
 PERFORM public.return_equipment_rental(r);
 SELECT used_qty INTO n FROM public.rental_items WHERE id=i;
 IF n<>0 THEN RAISE EXCEPTION 'Idempotent early return did not restore inventory'; END IF;
 SELECT sum(line_total) INTO n FROM public.visit_charges WHERE visit_id=v AND settled_sale_id IS NULL;
 IF n<>50 THEN RAISE EXCEPTION 'Early return erased rental fee'; END IF;
 r:=public.issue_equipment_rental(v,i,1);
 IF NOT EXISTS(SELECT 1 FROM public.cashbox_sessions WHERE tenant_id=t AND operator_id=u AND status='open') THEN
 INSERT INTO public.cashbox_sessions(tenant_id,operator_id) VALUES(t,u);
 END IF;
 s:=public.checkout_visit(v,'cash',0);
 SELECT total INTO n FROM public.sales WHERE id=s;
 IF n<>100 THEN RAISE EXCEPTION 'Exit did not collect both 50 AFN rental fees'; END IF;
 SELECT used_qty INTO n FROM public.rental_items WHERE id=i;
 IF n<>0 OR EXISTS(SELECT 1 FROM public.equipment_rentals WHERE visit_id=v AND returned_at IS NULL) THEN RAISE EXCEPTION 'Paid exit did not release equipment'; END IF;
 IF EXISTS(SELECT 1 FROM public.visit_charges WHERE visit_id=v AND settled_sale_id IS NULL) THEN RAISE EXCEPTION 'Exit left unpaid rental charges'; END IF;
 RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='Rental rollback checks passed';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'Rental rollback checks passed: reservation, over-rental, unpaid exit, early return, retained bill, 100 AFN payment, automatic return';
 END;
END $$;