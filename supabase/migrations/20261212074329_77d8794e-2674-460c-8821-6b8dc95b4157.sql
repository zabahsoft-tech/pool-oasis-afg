-- 1. POS prices must match catalog / open-tab / computed entry fee
DO $mig$
DECLARE d text;
BEGIN
  d := pg_get_functiondef('public.create_pos_sale'::regproc);
  d := replace(d, $a$    new_subtotal := new_subtotal + item_qty * item_price;
  END LOOP;$a$, $a$    IF NOT public.pos_line_price_ok(checkout_tenant_id, _customer_id, item_kind, item, item_price, _tab_charge_ids) THEN
      RAISE EXCEPTION 'price_mismatch';
    END IF;
    new_subtotal := new_subtotal + item_qty * item_price;
  END LOOP;
  PERFORM set_config('app.pos_trusted_membership_price', '', true);$a$);
  IF position('pos_line_price_ok' in d) = 0 THEN RAISE EXCEPTION 'create_pos_sale patch failed'; END IF;
  CREATE OR REPLACE FUNCTION public.pos_line_price_ok(_t uuid, _customer uuid, _kind text, _item jsonb, _price integer, _tab uuid[])
  RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $f$
  DECLARE pid uuid; catalog integer; trusted text;
  BEGIN
    IF _kind = 'entry' THEN
      IF _customer IS NULL THEN RETURN false; END IF;
      RETURN _price = coalesce((public.compute_entry_fee(_customer)->>'final')::integer, 0);
    END IF;
    IF _kind = 'product' THEN
      pid := (_item->>'product_id')::uuid;
      SELECT price INTO catalog FROM public.products WHERE id = pid AND tenant_id = _t;
      IF catalog IS NOT NULL AND catalog = _price THEN RETURN true; END IF;
      RETURN EXISTS (SELECT 1 FROM public.visit_charges WHERE tenant_id = _t AND settled_sale_id IS NULL
        AND id = ANY(coalesce(_tab,'{}')) AND product_id = pid AND unit_price = _price);
    END IF;
    IF _kind = 'membership' THEN
      pid := (_item->>'package_id')::uuid;
      SELECT price INTO catalog FROM public.packages WHERE id = pid AND tenant_id = _t;
      IF catalog IS NOT NULL AND catalog = _price THEN RETURN true; END IF;
      trusted := current_setting('app.pos_trusted_membership_price', true);
      IF trusted IS NOT NULL AND trusted = _price::text || ':' || pid::text THEN RETURN true; END IF;
      RETURN EXISTS (SELECT 1 FROM public.visit_charges WHERE tenant_id = _t AND settled_sale_id IS NULL
        AND id = ANY(coalesce(_tab,'{}')) AND package_id = pid AND unit_price = _price);
    END IF;
    RETURN false;
  END $f$;
  REVOKE EXECUTE ON FUNCTION public.pos_line_price_ok(uuid,uuid,text,jsonb,integer,uuid[]) FROM public, anon;
  GRANT EXECUTE ON FUNCTION public.pos_line_price_ok(uuid,uuid,text,jsonb,integer,uuid[]) TO authenticated, service_role;
  EXECUTE d;

  d := pg_get_functiondef('public.purchase_customer_membership'::regproc);
  d := replace(d, ' v_sale_id:=public.create_pos_sale(', $a$ PERFORM set_config('app.pos_trusted_membership_price', net_price::text || ':' || p.id::text, true);
 v_sale_id:=public.create_pos_sale($a$);
  IF position('pos_trusted_membership_price' in d) = 0 THEN RAISE EXCEPTION 'membership patch failed'; END IF;
  EXECUTE d;

  -- 2. Analytics require accounting view access
  FOR d IN SELECT pg_get_functiondef(p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('analytics_cohort_retention','analytics_hour_heatmap','analytics_attendance_forecast') LOOP
    IF position($a$if t is null then raise exception 'no_tenant'; end if;$a$ in d) > 0 THEN
      EXECUTE replace(d, $a$if t is null then raise exception 'no_tenant'; end if;$a$,
        $a$if t is null then raise exception 'no_tenant'; end if;
  if not public.can_view_accounting(t) then raise exception 'not_authorized'; end if;$a$);
    END IF;
  END LOOP;
  IF position('can_view_accounting' in pg_get_functiondef('public.analytics_cohort_retention'::regproc)) = 0 THEN RAISE EXCEPTION 'cohort patch failed'; END IF;

  -- 3. No self attendance corrections / self payroll adjustments
  d := pg_get_functiondef('public.correct_attendance'::regproc);
  d := replace(d, $a$IF NOT public.hr_is_manager(t) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;$a$,
    $a$IF NOT public.hr_is_manager(t) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  IF _user_id = auth.uid() AND NOT public.is_super_admin() THEN RAISE EXCEPTION 'hr_self_change_forbidden'; END IF;$a$);
  IF position('hr_self_change_forbidden' in d) = 0 THEN RAISE EXCEPTION 'attendance patch failed'; END IF;
  EXECUTE d;

  d := pg_get_functiondef('public.finalize_payroll'::regproc);
  d := replace(d, $a$    note := _adjustments->(row->>'user_id')->>'note';$a$,
    $a$    note := _adjustments->(row->>'user_id')->>'note';
    IF adj <> 0 AND (row->>'user_id')::uuid = auth.uid() AND NOT public.is_super_admin() THEN RAISE EXCEPTION 'hr_self_change_forbidden'; END IF;$a$);
  IF position('hr_self_change_forbidden' in d) = 0 THEN RAISE EXCEPTION 'payroll patch failed'; END IF;
  EXECUTE d;
END $mig$;

CREATE OR REPLACE FUNCTION public.guard_own_salary_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND coalesce(NEW.user_id, OLD.user_id) = auth.uid() AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'hr_self_change_forbidden';
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
DROP TRIGGER IF EXISTS guard_own_salary_change ON public.staff_salaries;
CREATE TRIGGER guard_own_salary_change BEFORE INSERT OR UPDATE OR DELETE ON public.staff_salaries
  FOR EACH ROW EXECUTE FUNCTION public.guard_own_salary_change();

CREATE OR REPLACE FUNCTION public.validate_hr_settings() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(NEW.grace_minutes,0) < 0 OR coalesce(NEW.late_per_minute,0) < 0 OR coalesce(NEW.early_per_minute,0) < 0
     OR coalesce(NEW.absence_fixed,0) < 0 OR coalesce(NEW.overtime_per_hour,0) < 0
     OR coalesce(NEW.working_days_per_month,1) <= 0 OR coalesce(NEW.annual_leave_days,0) < 0 OR coalesce(NEW.sick_leave_days,0) < 0 THEN
    RAISE EXCEPTION 'hr_invalid_settings';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS validate_hr_settings ON public.hr_settings;
CREATE TRIGGER validate_hr_settings BEFORE INSERT OR UPDATE ON public.hr_settings
  FOR EACH ROW EXECUTE FUNCTION public.validate_hr_settings();

-- 4. Support threads / reservations
CREATE OR REPLACE FUNCTION public.ensure_support_thread(_tenant_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tid uuid;
BEGIN
  IF auth.uid() IS NULL OR _tenant_id IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF NOT (public.is_super_admin() OR _tenant_id IS NOT DISTINCT FROM public.current_tenant_id()) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  INSERT INTO public.support_threads(tenant_id) VALUES (_tenant_id)
    ON CONFLICT (tenant_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO tid;
  RETURN tid;
END $$;
REVOKE EXECUTE ON FUNCTION public.ensure_support_thread(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ensure_support_thread(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cancel_reservation(_id uuid)
RETURNS reservations LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.reservations; slot public.session_slots%rowtype; cust public.customers%rowtype; is_staff boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO r FROM public.reservations WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  SELECT * INTO slot FROM public.session_slots WHERE id = r.session_slot_id;
  SELECT * INTO cust FROM public.customers WHERE id = r.customer_id;
  is_staff := r.tenant_id = public.current_tenant_id()
    AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('receptionist'));
  IF NOT is_staff AND (cust.user_id IS NULL OR cust.user_id IS DISTINCT FROM auth.uid()) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF NOT is_staff AND slot.starts_at <= now() + interval '2 hours' THEN
    RAISE EXCEPTION 'cancel_window_closed';
  END IF;
  UPDATE public.reservations SET status = 'cancelled' WHERE id = _id RETURNING * INTO r;
  RETURN r;
END $$;

-- 5. Customer list only for front-desk / sales staff
DROP POLICY IF EXISTS customers_select ON public.customers;
CREATE POLICY customers_select ON public.customers FOR SELECT TO authenticated
USING (
  public.is_super_admin() OR (
    tenant_id = public.current_tenant_id() AND (
      public.has_tenant_role('tenant_admin') OR public.has_tenant_role('receptionist') OR public.has_tenant_role('shopkeeper')
    )
  )
);

-- 6. One-time Telegram dispatch per notification
ALTER TABLE public.system_notifications ADD COLUMN IF NOT EXISTS telegram_dispatched_at timestamptz;