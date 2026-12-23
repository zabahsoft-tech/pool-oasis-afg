-- ===== Shift overage needs independent approval =====
ALTER TABLE public.cashbox_sessions
  ADD COLUMN IF NOT EXISTS closed_by uuid,
  ADD COLUMN IF NOT EXISTS overage_held integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS overage_approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS overage_approved_by uuid;

CREATE OR REPLACE FUNCTION public.guard_shift_overage_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF coalesce(current_setting('app.shift_close', true), '') = 'on' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.closed_by IS NOT NULL OR NEW.overage_held <> 0 OR NEW.overage_approved_at IS NOT NULL OR NEW.overage_approved_by IS NOT NULL THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.closed_by IS DISTINCT FROM OLD.closed_by
     OR NEW.overage_held IS DISTINCT FROM OLD.overage_held
     OR NEW.overage_approved_at IS DISTINCT FROM OLD.overage_approved_at
     OR NEW.overage_approved_by IS DISTINCT FROM OLD.overage_approved_by THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_shift_overage ON public.cashbox_sessions;
CREATE TRIGGER guard_shift_overage BEFORE INSERT OR UPDATE ON public.cashbox_sessions
  FOR EACH ROW EXECUTE FUNCTION public.guard_shift_overage_fields();

CREATE OR REPLACE FUNCTION public.close_shift(_session_id uuid, _closing_amount integer)
 RETURNS cashbox_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE row public.cashbox_sessions; cash_sales integer; cash_expenses integer; expected integer; counted integer; held integer; deposit integer; drawer uuid; main uuid; g uuid:=gen_random_uuid(); d date;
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
 -- Cash counted above what the records explain is held, not credited, until another admin approves it.
 held:=greatest(counted-expected,0);
 PERFORM set_config('app.shift_close','on',true);
 UPDATE public.cashbox_sessions SET status='closed',closed_at=now(),closing_amount=counted,expected_cash=expected,variance=counted-expected,closed_by=auth.uid(),overage_held=held WHERE id=_session_id RETURNING * INTO row;
 PERFORM set_config('app.shift_close','off',true);
 drawer:=partner_private.money_drawer_account(row.tenant_id);
 main:=partner_private.money_default_account(row.tenant_id,'cash');
 d:=(now() AT TIME ZONE 'UTC')::date;
 deposit:=(counted-held)-row.opening_float;
 IF deposit<>0 THEN
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,transfer_group,ref_id,note,occurred_on,created_by) VALUES
   (row.tenant_id,drawer,-deposit,'transfer_out',g,row.id,'Shift deposit',d,auth.uid()),
   (row.tenant_id,main,deposit,'transfer_in',g,row.id,'Shift deposit',d,auth.uid());
 END IF;
 IF row.variance<0 THEN
  INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on,created_by) VALUES
   (row.tenant_id,drawer,row.variance,'shift_variance',row.id,'Shift cash shortage',d,auth.uid());
 END IF;
 RETURN row;
END $function$;

CREATE OR REPLACE FUNCTION public.approve_shift_overage(_session_id uuid)
 RETURNS cashbox_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE row public.cashbox_sessions; drawer uuid; main uuid; g uuid:=gen_random_uuid(); d date:=(now() AT TIME ZONE 'UTC')::date;
BEGIN
 IF auth.uid() IS NULL OR NOT public.can_manage_accounting() OR NOT public.has_tenant_role('tenant_admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT * INTO row FROM public.cashbox_sessions WHERE id=_session_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'session_not_found'; END IF;
 IF row.tenant_id IS DISTINCT FROM public.current_tenant_id() THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF row.status<>'closed' OR row.overage_held<=0 OR row.overage_approved_at IS NOT NULL THEN RAISE EXCEPTION 'nothing_to_approve'; END IF;
 IF auth.uid()=row.operator_id OR auth.uid() IS NOT DISTINCT FROM row.closed_by THEN RAISE EXCEPTION 'self_approval_forbidden'; END IF;
 PERFORM set_config('app.shift_close','on',true);
 UPDATE public.cashbox_sessions SET overage_approved_at=now(),overage_approved_by=auth.uid() WHERE id=_session_id RETURNING * INTO row;
 PERFORM set_config('app.shift_close','off',true);
 drawer:=partner_private.money_drawer_account(row.tenant_id);
 main:=partner_private.money_default_account(row.tenant_id,'cash');
 INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,ref_id,note,occurred_on,created_by) VALUES
  (row.tenant_id,drawer,row.overage_held,'shift_variance',row.id,'Shift cash overage',d,auth.uid());
 INSERT INTO public.money_movements(tenant_id,account_id,amount,kind,transfer_group,ref_id,note,occurred_on,created_by) VALUES
  (row.tenant_id,drawer,-row.overage_held,'transfer_out',g,row.id,'Shift overage approved',d,auth.uid()),
  (row.tenant_id,main,row.overage_held,'transfer_in',g,row.id,'Shift overage approved',d,auth.uid());
 RETURN row;
END $function$;

REVOKE ALL ON FUNCTION public.approve_shift_overage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_shift_overage(uuid) TO authenticated;

-- ===== Self-signup customers wait for the pool's approval =====
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS signup_pending boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.customer_signup(_tenant_slug text, _full_name text, _phone text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t_id uuid;
  c_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into t_id from public.tenants where slug = _tenant_slug and status = 'active';
  if t_id is null then raise exception 'tenant_not_found_or_inactive'; end if;

  select id into c_id from public.customers where user_id = auth.uid() and tenant_id = t_id;
  if c_id is not null then
    insert into public.user_roles(user_id, tenant_id, role)
    values (auth.uid(), t_id, 'customer') on conflict do nothing;
    return c_id;
  end if;

  -- The pool has not confirmed this person yet: inactive until staff approve.
  insert into public.customers(tenant_id, user_id, full_name, phone, member_code, status, signup_pending)
  values (t_id, auth.uid(), coalesce(nullif(_full_name,''),'Customer'), nullif(_phone,''), '', 'inactive', true)
  returning id into c_id;

  insert into public.user_roles(user_id, tenant_id, role)
  values (auth.uid(), t_id, 'customer') on conflict do nothing;

  return c_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.restrict_customer_self_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  is_staff boolean;
BEGIN
  is_staff := public.is_super_admin()
    OR (NEW.tenant_id = public.current_tenant_id()
        AND (public.has_tenant_role('tenant_admin') OR public.has_tenant_role('receptionist')));
  IF is_staff THEN
    RETURN NEW;
  END IF;
  -- Self-update path: only the row owner can hit this; lock down staff-managed fields.
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.member_code IS DISTINCT FROM OLD.member_code
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.signup_pending IS DISTINCT FROM OLD.signup_pending
     OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
     OR NEW.medical_notes IS DISTINCT FROM OLD.medical_notes
     OR NEW.national_id IS DISTINCT FROM OLD.national_id
     OR NEW.entry_category IS DISTINCT FROM OLD.entry_category
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
  THEN
    RAISE EXCEPTION 'not_authorized_to_update_staff_managed_fields';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.guard_customer_self_booking()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.status <> 'reserved' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('reserved','checked_in') THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.customers c
              WHERE c.id = NEW.customer_id AND c.user_id = auth.uid() AND c.status <> 'active') THEN
    RAISE EXCEPTION 'customer_not_approved';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS reservations_guard_self_booking ON public.reservations;
CREATE TRIGGER reservations_guard_self_booking BEFORE INSERT OR UPDATE OF status ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.guard_customer_self_booking();