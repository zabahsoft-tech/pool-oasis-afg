DO $$
DECLARE f record; def text; old_list text := '(''tenant_admin'',''receptionist'',''shopkeeper'',''attendance_officer'')';
  new_list text := '(''tenant_admin'',''receptionist'',''shopkeeper'',''attendance_officer'',''employee'')';
  n int := 0;
BEGIN
  FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
           WHERE (ns.nspname = 'private' AND p.proname IN ('officer_clock','attendance_desk_today'))
              OR (ns.nspname = 'public' AND p.proname = 'compute_payroll') LOOP
    def := pg_get_functiondef(f.oid);
    IF position(old_list in def) = 0 THEN RAISE EXCEPTION 'staff role list not found in %', f.oid::regprocedure; END IF;
    EXECUTE replace(def, old_list, new_list);
    n := n + 1;
  END LOOP;
  IF n <> 3 THEN RAISE EXCEPTION 'expected 3 roster functions, patched %', n; END IF;
END $$;

ALTER POLICY shift_asg_write ON public.shift_assignments
WITH CHECK (
  public.hr_is_manager(tenant_id)
  AND EXISTS (SELECT 1 FROM public.user_roles ur
              WHERE ur.user_id = shift_assignments.user_id AND ur.tenant_id = shift_assignments.tenant_id
                AND ur.role IN ('tenant_admin','receptionist','shopkeeper','attendance_officer','employee'))
  AND EXISTS (SELECT 1 FROM public.shift_templates st
              WHERE st.id = shift_assignments.template_id AND st.tenant_id = shift_assignments.tenant_id)
);