
DO $$
DECLARE f record; d text;
BEGIN
  FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('tenant_usage','approve_join_request','admin_set_staff_active','admin_remove_staff','set_staff_role_atomic','tenant_billing_overview_for','compute_payroll')
  LOOP
    d := pg_get_functiondef(f.oid);
    d := replace(d, '''tenant_admin'',''receptionist'',''shopkeeper'')', '''tenant_admin'',''receptionist'',''shopkeeper'',''attendance_officer'')');
    EXECUTE d;
  END LOOP;
END $$;
