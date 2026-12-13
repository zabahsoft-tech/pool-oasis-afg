CREATE OR REPLACE FUNCTION private.hr_can_set_own_salary(_t uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT _t IS NOT NULL AND (public.is_super_admin() OR (
    EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id AND p.active
            WHERE ur.user_id=auth.uid() AND ur.tenant_id=_t AND ur.role='tenant_admin')
    AND NOT EXISTS (SELECT 1 FROM public.user_roles ur JOIN public.profiles p ON p.id=ur.user_id AND p.active
            WHERE ur.tenant_id=_t AND ur.user_id<>auth.uid()
              AND (ur.role='tenant_admin' OR (ur.role IN ('receptionist','shopkeeper') AND ur.accounting_access='manage')))))
$fn$;
REVOKE ALL ON FUNCTION private.hr_can_set_own_salary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.hr_can_set_own_salary(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.hr_can_set_own_salary()
RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'public' AS $fn$ SELECT private.hr_can_set_own_salary(public.current_tenant_id()) $fn$;
REVOKE ALL ON FUNCTION public.hr_can_set_own_salary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hr_can_set_own_salary() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_own_salary_change()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND coalesce(NEW.user_id, OLD.user_id) = auth.uid() AND NOT public.is_super_admin() THEN
    IF NOT private.hr_can_set_own_salary(coalesce(NEW.tenant_id, OLD.tenant_id)) THEN
      RAISE EXCEPTION 'hr_self_change_forbidden';
    END IF;
    INSERT INTO public.audit_logs(tenant_id,user_id,module,action,details)
    VALUES (coalesce(NEW.tenant_id, OLD.tenant_id), auth.uid(), 'hr', 'own_salary_set',
      jsonb_build_object('operation', TG_OP, 'before', CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END, 'after', CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END));
  END IF;
  RETURN coalesce(NEW, OLD);
END $function$;