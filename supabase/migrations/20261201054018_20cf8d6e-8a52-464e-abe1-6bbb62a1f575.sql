DROP POLICY IF EXISTS "Plans readable by anon" ON public.plans;
DROP POLICY IF EXISTS "Plans readable by all authenticated" ON public.plans;
CREATE POLICY "Plans readable by anon" ON public.plans FOR SELECT TO anon USING (archived_at IS NULL);
CREATE POLICY "Plans readable by all authenticated" ON public.plans FOR SELECT TO authenticated
USING (archived_at IS NULL OR public.is_super_admin() OR id = (SELECT t.plan_id FROM public.tenants t WHERE t.id = public.current_tenant_id()));