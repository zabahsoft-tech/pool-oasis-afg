
CREATE OR REPLACE FUNCTION public.hr_touch() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.hr_is_manager(_t uuid DEFAULT public.current_tenant_id()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _t IS NOT NULL AND public.can_manage_accounting(_t) $$;
REVOKE ALL ON FUNCTION public.hr_is_manager(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.hr_is_manager(uuid) TO authenticated, service_role;

CREATE TABLE public.hr_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  timezone text NOT NULL DEFAULT 'Asia/Kabul',
  opening_hours jsonb NOT NULL DEFAULT '[{"day":0,"open":true,"from":"08:00","to":"20:00"},{"day":1,"open":true,"from":"08:00","to":"20:00"},{"day":2,"open":true,"from":"08:00","to":"20:00"},{"day":3,"open":true,"from":"08:00","to":"20:00"},{"day":4,"open":true,"from":"08:00","to":"20:00"},{"day":5,"open":false,"from":"08:00","to":"20:00"},{"day":6,"open":true,"from":"08:00","to":"20:00"}]'::jsonb,
  grace_minutes integer NOT NULL DEFAULT 10,
  late_per_minute integer NOT NULL DEFAULT 0,
  early_per_minute integer NOT NULL DEFAULT 0,
  absence_mode text NOT NULL DEFAULT 'day',
  absence_fixed integer NOT NULL DEFAULT 0,
  overtime_per_hour integer NOT NULL DEFAULT 0,
  working_days_per_month integer NOT NULL DEFAULT 26,
  annual_leave_days integer NOT NULL DEFAULT 20,
  sick_leave_days integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.shift_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  break_minutes integer NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT 'chart-1',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.shift_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  template_id uuid NOT NULL REFERENCES public.shift_templates(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id, work_date)
);
CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  assignment_id uuid REFERENCES public.shift_assignments(id) ON DELETE SET NULL,
  clock_in timestamptz NOT NULL,
  clock_out timestamptz,
  late_minutes integer NOT NULL DEFAULT 0,
  early_minutes integer NOT NULL DEFAULT 0,
  overtime_minutes integer NOT NULL DEFAULT 0,
  corrected_by uuid,
  correction_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id, work_date)
);
CREATE TABLE public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  leave_type text NOT NULL DEFAULT 'annual',
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.staff_salaries (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  base_salary integer NOT NULL DEFAULT 0,
  allowances integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);
CREATE TABLE public.payslips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  year integer NOT NULL,
  month integer NOT NULL,
  base_salary integer NOT NULL DEFAULT 0,
  allowances integer NOT NULL DEFAULT 0,
  overtime_pay integer NOT NULL DEFAULT 0,
  absence_deduction integer NOT NULL DEFAULT 0,
  late_deduction integer NOT NULL DEFAULT 0,
  early_deduction integer NOT NULL DEFAULT 0,
  unpaid_leave_deduction integer NOT NULL DEFAULT 0,
  adjustment integer NOT NULL DEFAULT 0,
  adjustment_note text,
  net_pay integer NOT NULL DEFAULT 0,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'final',
  expense_id uuid REFERENCES public.expenses(id) ON DELETE SET NULL,
  finalized_by uuid,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id, year, month)
);

GRANT SELECT, INSERT, UPDATE ON public.hr_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shift_templates, public.shift_assignments, public.staff_salaries TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.leave_requests TO authenticated;
GRANT SELECT ON public.attendance_records, public.payslips TO authenticated;
GRANT ALL ON public.hr_settings, public.shift_templates, public.shift_assignments, public.attendance_records, public.leave_requests, public.staff_salaries, public.payslips TO service_role;

ALTER TABLE public.hr_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_salaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payslips ENABLE ROW LEVEL SECURITY;

CREATE POLICY hr_settings_read ON public.hr_settings FOR SELECT TO authenticated USING (tenant_id = public.current_tenant_id() OR public.is_super_admin());
CREATE POLICY hr_settings_ins ON public.hr_settings FOR INSERT TO authenticated WITH CHECK (public.hr_is_manager(tenant_id));
CREATE POLICY hr_settings_upd ON public.hr_settings FOR UPDATE TO authenticated USING (public.hr_is_manager(tenant_id)) WITH CHECK (public.hr_is_manager(tenant_id));

CREATE POLICY shift_tpl_read ON public.shift_templates FOR SELECT TO authenticated USING (tenant_id = public.current_tenant_id() OR public.is_super_admin());
CREATE POLICY shift_tpl_write ON public.shift_templates FOR ALL TO authenticated USING (public.hr_is_manager(tenant_id)) WITH CHECK (public.hr_is_manager(tenant_id));

CREATE POLICY shift_asg_read ON public.shift_assignments FOR SELECT TO authenticated USING (tenant_id = public.current_tenant_id() OR public.is_super_admin());
CREATE POLICY shift_asg_write ON public.shift_assignments FOR ALL TO authenticated USING (public.hr_is_manager(tenant_id)) WITH CHECK (public.hr_is_manager(tenant_id) AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = shift_assignments.user_id AND ur.tenant_id = shift_assignments.tenant_id AND ur.role IN ('tenant_admin','receptionist','shopkeeper')) AND EXISTS (SELECT 1 FROM public.shift_templates st WHERE st.id = template_id AND st.tenant_id = shift_assignments.tenant_id));

CREATE POLICY attendance_read ON public.attendance_records FOR SELECT TO authenticated USING ((tenant_id = public.current_tenant_id() AND user_id = auth.uid()) OR public.hr_is_manager(tenant_id));

CREATE POLICY leave_read ON public.leave_requests FOR SELECT TO authenticated USING ((tenant_id = public.current_tenant_id() AND user_id = auth.uid()) OR public.hr_is_manager(tenant_id));
CREATE POLICY leave_ins ON public.leave_requests FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND tenant_id = public.current_tenant_id() AND status = 'pending' AND reviewed_by IS NULL AND ends_on >= starts_on AND leave_type IN ('annual','sick','unpaid','other'));
CREATE POLICY leave_del ON public.leave_requests FOR DELETE TO authenticated USING (user_id = auth.uid() AND status = 'pending');

CREATE POLICY salary_read ON public.staff_salaries FOR SELECT TO authenticated USING ((tenant_id = public.current_tenant_id() AND user_id = auth.uid()) OR public.hr_is_manager(tenant_id));
CREATE POLICY salary_write ON public.staff_salaries FOR ALL TO authenticated USING (public.hr_is_manager(tenant_id)) WITH CHECK (public.hr_is_manager(tenant_id) AND base_salary >= 0 AND allowances >= 0);

CREATE POLICY payslip_read ON public.payslips FOR SELECT TO authenticated USING ((tenant_id = public.current_tenant_id() AND user_id = auth.uid()) OR public.hr_is_manager(tenant_id));

DO $$ DECLARE tab text; BEGIN FOREACH tab IN ARRAY ARRAY['hr_settings','shift_templates','shift_assignments','attendance_records','leave_requests','staff_salaries','payslips'] LOOP
  EXECUTE format('CREATE TRIGGER hr_touch BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.hr_touch()', tab);
  EXECUTE format('CREATE TRIGGER hr_subscription BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.enforce_subscription_read_only()', tab);
END LOOP; END $$;

CREATE OR REPLACE FUNCTION public.hr_settings_for(_t uuid) RETURNS public.hr_settings
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.hr_settings; BEGIN
  SELECT * INTO s FROM public.hr_settings WHERE tenant_id=_t;
  IF NOT FOUND THEN s := ROW(_t,'Asia/Kabul','[]'::jsonb,10,0,0,'day',0,0,26,20,10,now(),now())::public.hr_settings; END IF;
  RETURN s; END $$;
REVOKE ALL ON FUNCTION public.hr_settings_for(uuid) FROM public, anon, authenticated;

-- recompute late/early/overtime from times and the scheduled shift
CREATE OR REPLACE FUNCTION public._hr_recompute(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.attendance_records; s public.hr_settings; st public.shift_templates; a uuid; ti time; tout time;
BEGIN
  SELECT * INTO r FROM public.attendance_records WHERE id=_id;
  s := public.hr_settings_for(r.tenant_id);
  SELECT sa.id INTO a FROM public.shift_assignments sa WHERE sa.tenant_id=r.tenant_id AND sa.user_id=r.user_id AND sa.work_date=r.work_date;
  IF a IS NULL THEN UPDATE public.attendance_records SET assignment_id=NULL, late_minutes=0, early_minutes=0, overtime_minutes=0 WHERE id=_id; RETURN; END IF;
  SELECT st2.* INTO st FROM public.shift_assignments sa JOIN public.shift_templates st2 ON st2.id=sa.template_id WHERE sa.id=a;
  ti := (r.clock_in AT TIME ZONE s.timezone)::time;
  tout := CASE WHEN r.clock_out IS NULL THEN NULL ELSE (r.clock_out AT TIME ZONE s.timezone)::time END;
  UPDATE public.attendance_records SET assignment_id=a,
    late_minutes = GREATEST(0, (EXTRACT(EPOCH FROM (ti - st.start_time))/60)::int - s.grace_minutes),
    early_minutes = CASE WHEN tout IS NULL THEN 0 ELSE GREATEST(0, (EXTRACT(EPOCH FROM (st.end_time - tout))/60)::int) END,
    overtime_minutes = CASE WHEN tout IS NULL THEN 0 ELSE GREATEST(0, (EXTRACT(EPOCH FROM (tout - st.end_time))/60)::int) END
  WHERE id=_id;
END $$;
REVOKE ALL ON FUNCTION public._hr_recompute(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.clock_in() RETURNS public.attendance_records
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid := public.current_tenant_id(); s public.hr_settings; d date; rid uuid; r public.attendance_records;
BEGIN
  IF t IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id WHERE ur.user_id=auth.uid() AND ur.tenant_id=t AND p.active AND ur.role IN ('tenant_admin','receptionist','shopkeeper')) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  s := public.hr_settings_for(t); d := (now() AT TIME ZONE s.timezone)::date;
  IF EXISTS (SELECT 1 FROM public.attendance_records WHERE tenant_id=t AND user_id=auth.uid() AND work_date=d) THEN RAISE EXCEPTION 'hr_already_clocked_in'; END IF;
  INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in) VALUES (t,auth.uid(),d,now()) RETURNING id INTO rid;
  PERFORM public._hr_recompute(rid);
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.clock_out() RETURNS public.attendance_records
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid := public.current_tenant_id(); rid uuid; r public.attendance_records;
BEGIN
  SELECT id INTO rid FROM public.attendance_records WHERE tenant_id=t AND user_id=auth.uid() AND clock_out IS NULL ORDER BY clock_in DESC LIMIT 1 FOR UPDATE;
  IF rid IS NULL THEN RAISE EXCEPTION 'hr_not_clocked_in'; END IF;
  UPDATE public.attendance_records SET clock_out=now() WHERE id=rid;
  PERFORM public._hr_recompute(rid);
  SELECT * INTO r FROM public.attendance_records WHERE id=rid; RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.correct_attendance(_user_id uuid, _work_date date, _clock_in timestamptz, _clock_out timestamptz, _reason text, _delete boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid := public.current_tenant_id(); rid uuid; old jsonb;
BEGIN
  IF NOT public.hr_is_manager(t) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  IF coalesce(btrim(_reason),'')='' THEN RAISE EXCEPTION 'hr_reason_required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND tenant_id=t) THEN RAISE EXCEPTION 'hr_not_staff'; END IF;
  IF EXISTS (SELECT 1 FROM public.payslips WHERE tenant_id=t AND user_id=_user_id AND year=EXTRACT(YEAR FROM _work_date) AND month=EXTRACT(MONTH FROM _work_date) AND status='paid') THEN RAISE EXCEPTION 'hr_period_paid'; END IF;
  SELECT id, to_jsonb(a) INTO rid, old FROM public.attendance_records a WHERE tenant_id=t AND user_id=_user_id AND work_date=_work_date FOR UPDATE;
  IF _delete THEN
    DELETE FROM public.attendance_records WHERE id=rid;
  ELSE
    IF _clock_in IS NULL OR (_clock_out IS NOT NULL AND _clock_out <= _clock_in) THEN RAISE EXCEPTION 'hr_invalid_times'; END IF;
    IF rid IS NULL THEN
      INSERT INTO public.attendance_records(tenant_id,user_id,work_date,clock_in,clock_out,corrected_by,correction_reason) VALUES (t,_user_id,_work_date,_clock_in,_clock_out,auth.uid(),_reason) RETURNING id INTO rid;
    ELSE
      UPDATE public.attendance_records SET clock_in=_clock_in, clock_out=_clock_out, corrected_by=auth.uid(), correction_reason=_reason WHERE id=rid;
    END IF;
    PERFORM public._hr_recompute(rid);
  END IF;
  INSERT INTO public.audit_logs(tenant_id,user_id,module,action,details) VALUES (t,auth.uid(),'hr','attendance_corrected',jsonb_build_object('staff',_user_id,'date',_work_date,'reason',_reason,'before',old,'deleted',_delete));
END $$;

CREATE OR REPLACE FUNCTION public.hr_leave_used(_t uuid, _u uuid, _type text, _year int, _exclude uuid DEFAULT NULL) RETURNS int
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT coalesce(sum((LEAST(ends_on, make_date(_year,12,31)) - GREATEST(starts_on, make_date(_year,1,1))) + 1),0)::int
  FROM public.leave_requests WHERE tenant_id=_t AND user_id=_u AND leave_type=_type AND status='approved'
   AND starts_on <= make_date(_year,12,31) AND ends_on >= make_date(_year,1,1) AND id IS DISTINCT FROM _exclude
$$;
REVOKE ALL ON FUNCTION public.hr_leave_used(uuid,uuid,text,int,uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.review_leave(_id uuid, _approve boolean, _note text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.leave_requests; s public.hr_settings; days int; allowed int;
BEGIN
  SELECT * INTO r FROM public.leave_requests WHERE id=_id FOR UPDATE;
  IF r.id IS NULL OR NOT public.hr_is_manager(r.tenant_id) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'hr_leave_reviewed'; END IF;
  IF _approve AND r.leave_type IN ('annual','sick') THEN
    s := public.hr_settings_for(r.tenant_id);
    allowed := CASE r.leave_type WHEN 'annual' THEN s.annual_leave_days ELSE s.sick_leave_days END;
    days := (r.ends_on - r.starts_on) + 1;
    IF public.hr_leave_used(r.tenant_id, r.user_id, r.leave_type, EXTRACT(YEAR FROM r.starts_on)::int) + days > allowed THEN RAISE EXCEPTION 'hr_leave_balance_exceeded'; END IF;
  END IF;
  UPDATE public.leave_requests SET status = CASE WHEN _approve THEN 'approved' ELSE 'declined' END, reviewed_by=auth.uid(), reviewed_at=now(), review_note=_note WHERE id=_id;
  INSERT INTO public.system_notifications(tenant_id,user_id,audience,kind,title,body,link)
  VALUES (r.tenant_id, r.user_id, 'user', 'announcement', CASE WHEN _approve THEN 'Leave request approved' ELSE 'Leave request declined' END, to_char(r.starts_on,'YYYY-MM-DD')||' → '||to_char(r.ends_on,'YYYY-MM-DD')||coalesce(' · '||_note,''), '/app/hr?tab=leave');
END $$;

CREATE OR REPLACE FUNCTION public.notify_leave_request() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  INSERT INTO public.system_notifications(tenant_id,audience,kind,title,body,link)
  VALUES (NEW.tenant_id,'tenant_admin','announcement','New leave request',
    coalesce((SELECT full_name FROM public.profiles WHERE id=NEW.user_id),'Staff')||' · '||to_char(NEW.starts_on,'YYYY-MM-DD')||' → '||to_char(NEW.ends_on,'YYYY-MM-DD'),'/app/hr?tab=leave');
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_leave_request() FROM public, anon, authenticated;
CREATE TRIGGER notify_leave_request AFTER INSERT ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.notify_leave_request();

CREATE OR REPLACE FUNCTION public.compute_payroll(_year int, _month int) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid := public.current_tenant_id(); s public.hr_settings; ms date; me date; today date; nowt time;
  u record; dd record; out jsonb := '[]'::jsonb;
  base int; allow int; dayrate numeric; scheduled int; present int; absent int; leave_paid int; leave_unpaid int; late int; early int; ot int;
  abs_d int; late_d int; early_d int; unpaid_d int; ot_p int; ps public.payslips;
BEGIN
  IF NOT public.hr_is_manager(t) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  IF _month < 1 OR _month > 12 THEN RAISE EXCEPTION 'hr_invalid_period'; END IF;
  s := public.hr_settings_for(t);
  ms := make_date(_year,_month,1); me := (ms + interval '1 month - 1 day')::date;
  today := (now() AT TIME ZONE s.timezone)::date; nowt := (now() AT TIME ZONE s.timezone)::time;
  FOR u IN SELECT DISTINCT ur.user_id, p.full_name FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id
           WHERE ur.tenant_id=t AND ur.role IN ('tenant_admin','receptionist','shopkeeper') ORDER BY p.full_name LOOP
    SELECT coalesce(base_salary,0), coalesce(allowances,0) INTO base, allow FROM public.staff_salaries WHERE tenant_id=t AND user_id=u.user_id;
    base := coalesce(base,0); allow := coalesce(allow,0);
    dayrate := base::numeric / GREATEST(s.working_days_per_month,1);
    scheduled:=0; present:=0; absent:=0; leave_paid:=0; leave_unpaid:=0;
    FOR dd IN SELECT sa.work_date, st.end_time,
        EXISTS (SELECT 1 FROM public.attendance_records ar WHERE ar.tenant_id=t AND ar.user_id=u.user_id AND ar.work_date=sa.work_date) AS came,
        (SELECT lr.leave_type FROM public.leave_requests lr WHERE lr.tenant_id=t AND lr.user_id=u.user_id AND lr.status='approved' AND sa.work_date BETWEEN lr.starts_on AND lr.ends_on LIMIT 1) AS lt
      FROM public.shift_assignments sa JOIN public.shift_templates st ON st.id=sa.template_id
      WHERE sa.tenant_id=t AND sa.user_id=u.user_id AND sa.work_date BETWEEN ms AND me LOOP
      scheduled := scheduled+1;
      IF dd.came THEN present:=present+1;
      ELSIF dd.lt = 'unpaid' THEN leave_unpaid:=leave_unpaid+1;
      ELSIF dd.lt IS NOT NULL THEN leave_paid:=leave_paid+1;
      ELSIF dd.work_date < today OR (dd.work_date = today AND nowt > dd.end_time) THEN absent:=absent+1;
      END IF;
    END LOOP;
    SELECT coalesce(sum(late_minutes),0), coalesce(sum(early_minutes),0), coalesce(sum(overtime_minutes),0) INTO late, early, ot
      FROM public.attendance_records WHERE tenant_id=t AND user_id=u.user_id AND work_date BETWEEN ms AND me;
    abs_d := round(CASE WHEN s.absence_mode='fixed' THEN absent*s.absence_fixed ELSE absent*dayrate END);
    unpaid_d := round(leave_unpaid*dayrate);
    late_d := late*s.late_per_minute; early_d := early*s.early_per_minute;
    ot_p := round(ot::numeric/60*s.overtime_per_hour);
    SELECT * INTO ps FROM public.payslips WHERE tenant_id=t AND user_id=u.user_id AND year=_year AND month=_month;
    out := out || jsonb_build_object('user_id',u.user_id,'full_name',u.full_name,'base_salary',base,'allowances',allow,
      'scheduled_days',scheduled,'present_days',present,'absent_days',absent,'paid_leave_days',leave_paid,'unpaid_leave_days',leave_unpaid,
      'late_minutes',late,'early_minutes',early,'overtime_minutes',ot,
      'absence_deduction',abs_d,'unpaid_leave_deduction',unpaid_d,'late_deduction',late_d,'early_deduction',early_d,'overtime_pay',ot_p,
      'net_before_adjustment', base+allow+ot_p-abs_d-unpaid_d-late_d-early_d,
      'payslip', CASE WHEN ps.id IS NULL THEN NULL ELSE to_jsonb(ps) END);
  END LOOP;
  RETURN out;
END $$;

CREATE OR REPLACE FUNCTION public.finalize_payroll(_year int, _month int, _adjustments jsonb DEFAULT '{}'::jsonb) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t uuid := public.current_tenant_id(); row jsonb; adj int; note text; n int := 0;
BEGIN
  IF NOT public.hr_is_manager(t) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  PERFORM 1 FROM public.tenants WHERE id=t FOR UPDATE;
  FOR row IN SELECT * FROM jsonb_array_elements(public.compute_payroll(_year,_month)) LOOP
    IF (row->'payslip'->>'status') = 'paid' THEN CONTINUE; END IF;
    adj := coalesce((_adjustments->(row->>'user_id')->>'amount')::int, 0);
    note := _adjustments->(row->>'user_id')->>'note';
    INSERT INTO public.payslips(tenant_id,user_id,year,month,base_salary,allowances,overtime_pay,absence_deduction,late_deduction,early_deduction,unpaid_leave_deduction,adjustment,adjustment_note,net_pay,details,status,finalized_by)
    VALUES (t,(row->>'user_id')::uuid,_year,_month,(row->>'base_salary')::int,(row->>'allowances')::int,(row->>'overtime_pay')::int,(row->>'absence_deduction')::int,(row->>'late_deduction')::int,(row->>'early_deduction')::int,(row->>'unpaid_leave_deduction')::int,adj,note,
      GREATEST(0,(row->>'net_before_adjustment')::int + adj), row - 'payslip','final',auth.uid())
    ON CONFLICT (tenant_id,user_id,year,month) DO UPDATE SET base_salary=EXCLUDED.base_salary, allowances=EXCLUDED.allowances, overtime_pay=EXCLUDED.overtime_pay,
      absence_deduction=EXCLUDED.absence_deduction, late_deduction=EXCLUDED.late_deduction, early_deduction=EXCLUDED.early_deduction, unpaid_leave_deduction=EXCLUDED.unpaid_leave_deduction,
      adjustment=EXCLUDED.adjustment, adjustment_note=EXCLUDED.adjustment_note, net_pay=EXCLUDED.net_pay, details=EXCLUDED.details, finalized_by=EXCLUDED.finalized_by
    WHERE public.payslips.status <> 'paid';
    n := n+1;
  END LOOP;
  INSERT INTO public.audit_logs(tenant_id,user_id,module,action,details) VALUES (t,auth.uid(),'hr','payroll_finalized',jsonb_build_object('year',_year,'month',_month,'count',n));
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.mark_payslip_paid(_id uuid, _method public.expense_payment_method DEFAULT 'cash') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.payslips; e uuid; nm text;
BEGIN
  SELECT * INTO p FROM public.payslips WHERE id=_id FOR UPDATE;
  IF p.id IS NULL OR NOT public.hr_is_manager(p.tenant_id) THEN RAISE EXCEPTION 'hr_forbidden'; END IF;
  IF p.status = 'paid' THEN RAISE EXCEPTION 'hr_already_paid'; END IF;
  SELECT full_name INTO nm FROM public.profiles WHERE id=p.user_id;
  INSERT INTO public.expenses(tenant_id,category,amount,payment_method,paid_at,vendor,note,created_by)
  VALUES (p.tenant_id,'salary',p.net_pay,_method,(now() AT TIME ZONE (public.hr_settings_for(p.tenant_id)).timezone)::date,nm,'Salary '||p.year||'-'||lpad(p.month::text,2,'0'),auth.uid()) RETURNING id INTO e;
  UPDATE public.payslips SET status='paid', paid_at=now(), expense_id=e WHERE id=_id;
  INSERT INTO public.audit_logs(tenant_id,user_id,module,action,details) VALUES (p.tenant_id,auth.uid(),'hr','payslip_paid',jsonb_build_object('payslip',_id,'expense',e,'amount',p.net_pay));
  RETURN e;
END $$;

REVOKE ALL ON FUNCTION public.clock_in(), public.clock_out(), public.correct_attendance(uuid,date,timestamptz,timestamptz,text,boolean), public.review_leave(uuid,boolean,text), public.compute_payroll(int,int), public.finalize_payroll(int,int,jsonb), public.mark_payslip_paid(uuid,public.expense_payment_method) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.clock_in(), public.clock_out(), public.correct_attendance(uuid,date,timestamptz,timestamptz,text,boolean), public.review_leave(uuid,boolean,text), public.compute_payroll(int,int), public.finalize_payroll(int,int,jsonb), public.mark_payslip_paid(uuid,public.expense_payment_method) TO authenticated;
