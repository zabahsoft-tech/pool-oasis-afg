-- Run through the migration tool. All fixture writes roll back together.
DO $test$
DECLARE
  t uuid := gen_random_uuid(); manager uuid; officer uuid;
  product uuid := gen_random_uuid(); package uuid := gen_random_uuid(); customer uuid;
  receipt uuid; denied boolean; n integer;
BEGIN
  SELECT r.user_id INTO manager FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id
    WHERE r.role='tenant_admin' AND p.active AND NOT EXISTS (
      SELECT 1 FROM public.user_roles s WHERE s.user_id=r.user_id AND s.role='super_admin') LIMIT 1;
  SELECT r.user_id INTO officer FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id
    WHERE r.user_id<>manager AND p.active AND NOT EXISTS (
      SELECT 1 FROM public.user_roles s WHERE s.user_id=r.user_id AND s.role='super_admin') LIMIT 1;
  IF manager IS NULL OR officer IS NULL THEN RAISE EXCEPTION 'Two existing active test actors are required'; END IF;
  BEGIN
    PERFORM set_config('request.jwt.claim.sub','',true);
    PERFORM set_config('request.jwt.claims','{}',true);
    PERFORM set_config('request.headers','{}',true);
    INSERT INTO public.tenants(id,name,slug) VALUES(t,'Security rollback test','security-rollback-'||t::text);
    INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES(manager,t,'tenant_admin'),(officer,t,'attendance_officer');
    INSERT INTO public.products(id,tenant_id,name,price,stock_qty) VALUES(product,t,'Test product',100,NULL);
    INSERT INTO public.packages(id,tenant_id,name,type,price,entries_included) VALUES(package,t,'Test package','multi_entry',200,2);
    INSERT INTO public.customers(tenant_id,full_name) VALUES(t,'Isolated test customer') RETURNING id INTO customer;
    INSERT INTO public.staff_salaries(tenant_id,user_id,base_salary,allowances) VALUES(t,manager,1000,0);
    INSERT INTO public.cashbox_sessions(tenant_id,operator_id,opening_float) VALUES(t,manager,0);

    PERFORM set_config('request.jwt.claim.sub',manager::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',manager,'role','authenticated')::text,true);
    PERFORM set_config('request.headers',jsonb_build_object('x-tenant-id',t)::text,true);
    denied:=false;
    BEGIN
      PERFORM public.create_pos_sale(NULL,'cash',0,jsonb_build_array(jsonb_build_object('kind','product','product_id',product,'qty',1,'unit_price',1)));
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'price_mismatch' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Forged product price accepted'; END IF;
    receipt:=public.create_pos_sale(NULL,'cash',0,jsonb_build_array(jsonb_build_object('kind','product','product_id',product,'qty',1,'unit_price',100)));
    IF (SELECT total FROM public.sales WHERE id=receipt) IS DISTINCT FROM 100 THEN RAISE EXCEPTION 'Valid sale total changed'; END IF;
    receipt:=public.purchase_customer_membership(customer,package,25,'cash');
    IF (SELECT total FROM public.sales WHERE id=receipt) IS DISTINCT FROM 150 THEN RAISE EXCEPTION 'Membership discount broken'; END IF;

    denied:=false;
    BEGIN UPDATE public.staff_salaries SET base_salary=2000 WHERE tenant_id=t AND user_id=manager;
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'hr_self_change_forbidden' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Self salary change accepted'; END IF;
    denied:=false;
    BEGIN PERFORM public.correct_attendance(manager,current_date,now()-interval '10 hours',now(),'Test',false);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'hr_self_change_forbidden' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Self attendance correction accepted'; END IF;
    denied:=false;
    BEGIN PERFORM public.finalize_payroll(extract(year from current_date)::integer,extract(month from current_date)::integer,jsonb_build_object(manager::text,jsonb_build_object('amount',1000)));
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'hr_self_change_forbidden' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Self payroll adjustment accepted'; END IF;
    denied:=false;
    BEGIN INSERT INTO public.hr_settings(tenant_id,absence_fixed) VALUES(t,-100);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'hr_invalid_settings' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Negative payroll rate accepted'; END IF;
    IF public.ensure_support_thread(t) IS NULL THEN RAISE EXCEPTION 'Valid support request broken'; END IF;
    denied:=false;
    BEGIN PERFORM public.ensure_support_thread(gen_random_uuid());
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'not_authorized' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Cross-pool support request accepted'; END IF;

    PERFORM set_config('request.jwt.claim.sub',officer::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',officer,'role','authenticated')::text,true);
    denied:=false;
    BEGIN PERFORM public.analytics_cohort_retention();
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'not_authorized' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Attendance officer read private analytics'; END IF;
    EXECUTE 'SET LOCAL ROLE authenticated';
    SELECT count(*) INTO n FROM public.customers WHERE tenant_id=t;
    IF n<>0 THEN RAISE EXCEPTION 'Attendance officer read customers'; END IF;
    RAISE EXCEPTION USING ERRCODE='Z9001', MESSAGE='rollback_test_complete';
  EXCEPTION WHEN SQLSTATE 'Z9001' THEN
    RAISE NOTICE 'Eleven security assertions passed; fixtures rolled back';
  END;
  IF EXISTS(SELECT 1 FROM public.tenants WHERE id=t) THEN RAISE EXCEPTION 'Fixture pool remained'; END IF;
END $test$;

DO $test$
DECLARE t uuid:=gen_random_uuid(); manager uuid; seller uuid; customer uuid; slot uuid; booking uuid; denied boolean;
BEGIN
  SELECT r.user_id INTO manager FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id
    WHERE r.role='tenant_admin' AND p.active AND NOT EXISTS(SELECT 1 FROM public.user_roles s WHERE s.user_id=r.user_id AND s.role='super_admin') LIMIT 1;
  SELECT r.user_id INTO seller FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id
    WHERE r.user_id<>manager AND p.active AND NOT EXISTS(SELECT 1 FROM public.user_roles s WHERE s.user_id=r.user_id AND s.role='super_admin') LIMIT 1;
  IF manager IS NULL OR seller IS NULL THEN RAISE EXCEPTION 'Missing test actors'; END IF;
  BEGIN
    PERFORM set_config('request.jwt.claim.sub','',true); PERFORM set_config('request.jwt.claims','{}',true); PERFORM set_config('request.headers','{}',true);
    INSERT INTO public.tenants(id,name,slug,plan_id,paid_until) VALUES(t,'Booking rollback test','booking-rollback-'||t::text,(SELECT id FROM public.plans WHERE coalesce((features->>'sessions')::boolean,true) LIMIT 1),now()+interval '1 day');
    INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES(manager,t,'tenant_admin'),(seller,t,'shopkeeper');
    INSERT INTO public.customers(tenant_id,full_name) VALUES(t,'Unlinked customer') RETURNING id INTO customer;
    INSERT INTO public.session_slots(tenant_id,name,starts_at,ends_at) VALUES(t,'Test',now()+interval '1 day',now()+interval '1 day 1 hour') RETURNING id INTO slot;
    INSERT INTO public.reservations(tenant_id,customer_id,session_slot_id) VALUES(t,customer,slot) RETURNING id INTO booking;
    PERFORM set_config('request.jwt.claim.sub',seller::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',seller,'role','authenticated')::text,true);
    PERFORM set_config('request.headers',jsonb_build_object('x-tenant-id',t)::text,true);
    denied:=false;
    BEGIN PERFORM public.cancel_reservation(booking);
    EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'not_authorized' THEN RAISE; END IF; denied:=true; END;
    IF NOT denied THEN RAISE EXCEPTION 'Shopkeeper cancelled unlinked customer booking'; END IF;
    PERFORM set_config('request.jwt.claim.sub',manager::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',manager,'role','authenticated')::text,true);
    PERFORM public.cancel_reservation(booking);
    IF (SELECT status FROM public.reservations WHERE id=booking) IS DISTINCT FROM 'cancelled'::public.reservation_status THEN RAISE EXCEPTION 'Owner cancellation broken'; END IF;
    RAISE EXCEPTION USING ERRCODE='Z9001', MESSAGE='rollback_test_complete';
  EXCEPTION WHEN SQLSTATE 'Z9001' THEN RAISE NOTICE 'Booking ownership and authorized cancellation passed; fixtures rolled back'; END;
  IF EXISTS(SELECT 1 FROM public.tenants WHERE id=t) THEN RAISE EXCEPTION 'Fixture remained'; END IF;
END $test$;