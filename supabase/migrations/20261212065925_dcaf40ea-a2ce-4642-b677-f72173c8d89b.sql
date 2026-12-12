CREATE TEMP TABLE staff_deletion_probe(id uuid PRIMARY KEY) ON COMMIT DROP;
CREATE TRIGGER staff_deletion_probe_guard BEFORE DELETE ON staff_deletion_probe FOR EACH ROW EXECUTE FUNCTION public.guard_staff_auth_deletion();
CREATE TRIGGER staff_deletion_probe_cleanup AFTER DELETE ON staff_deletion_probe FOR EACH ROW EXECUTE FUNCTION public.anonymize_deleted_auth_profile();
DO $test$
DECLARE tid uuid:=gen_random_uuid(); uid uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); baseline numeric; after_total numeric; blocked boolean:=false;
BEGIN
  BEGIN
    INSERT INTO public.tenants(id,name,status) VALUES(tid,'Temporary staff deletion regression','active');
    INSERT INTO public.profiles(id,tenant_id,full_name,phone,active) VALUES(uid,tid,'Temporary staff',NULL,true);
    INSERT INTO staff_deletion_probe(id) VALUES(uid);
    INSERT INTO public.cashbox_sessions(id,tenant_id,operator_id,opening_float,status) VALUES(sid,tid,uid,10,'open');
    INSERT INTO public.sales(tenant_id,operator_id,cashbox_session_id,subtotal,total,payment_method,status) VALUES(tid,uid,sid,25,25,'cash','completed');
    SELECT sum(amount) INTO baseline FROM public.money_movements WHERE tenant_id=tid;
    BEGIN
      DELETE FROM staff_deletion_probe WHERE id=uid;
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM <> 'staff_has_open_shift' THEN RAISE; END IF;
      blocked:=true;
    END;
    IF NOT blocked OR NOT EXISTS(SELECT 1 FROM staff_deletion_probe WHERE id=uid) THEN RAISE EXCEPTION 'open shift deletion protection failed'; END IF;
    UPDATE public.cashbox_sessions SET status='closed',closed_at=now() WHERE id=sid;
    DELETE FROM staff_deletion_probe WHERE id=uid;
    IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=uid AND NOT active AND full_name IS NULL) THEN RAISE EXCEPTION 'historical profile anonymization failed'; END IF;
    IF (SELECT sum(total) FROM public.sales WHERE tenant_id=tid) IS DISTINCT FROM 25::numeric THEN RAISE EXCEPTION 'sales total changed'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.cashbox_sessions WHERE id=sid AND operator_id=uid AND status='closed' AND opening_float=10) THEN RAISE EXCEPTION 'closed shift history changed'; END IF;
    SELECT sum(amount) INTO after_total FROM public.money_movements WHERE tenant_id=tid;
    IF after_total IS DISTINCT FROM baseline THEN RAISE EXCEPTION 'cash amount changed'; END IF;
    RAISE EXCEPTION USING ERRCODE='P9001', MESSAGE='rollback successful deletion regression';
  EXCEPTION WHEN SQLSTATE 'P9001' THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.tenants WHERE id=tid) OR EXISTS(SELECT 1 FROM public.profiles WHERE id=uid) THEN RAISE EXCEPTION 'temporary regression data retained'; END IF;
END $test$;