DO $test$
DECLARE t uuid:=gen_random_uuid(); manager uuid; seller uuid; customer uuid; slot uuid; booking uuid; denied boolean;
BEGIN
  SELECT r.user_id INTO manager FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id WHERE r.role='tenant_admin' AND p.active AND NOT EXISTS(SELECT 1 FROM public.user_roles s WHERE s.user_id=r.user_id AND s.role='super_admin') LIMIT 1;
  SELECT r.user_id INTO seller FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id WHERE r.user_id<>manager AND p.active AND NOT EXISTS(SELECT 1 FROM public.user_roles s WHERE s.user_id=r.user_id AND s.role='super_admin') LIMIT 1;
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