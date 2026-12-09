CREATE TABLE public.tenant_calendar_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  en text NOT NULL DEFAULT 'gregory' CHECK (en IN ('gregory','persian')),
  fa text NOT NULL DEFAULT 'persian' CHECK (fa IN ('gregory','persian')),
  ps text NOT NULL DEFAULT 'persian' CHECK (ps IN ('gregory','persian')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.tenant_calendar_settings TO authenticated;
GRANT ALL ON public.tenant_calendar_settings TO service_role;
ALTER TABLE public.tenant_calendar_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY calendar_read ON public.tenant_calendar_settings FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND active)
  AND (tenant_id = public.current_tenant_id() OR public.is_super_admin()));
CREATE POLICY calendar_create ON public.tenant_calendar_settings FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND active)
  AND (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))));
CREATE POLICY calendar_update ON public.tenant_calendar_settings FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND active)
  AND (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))))
WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND active)
  AND (public.is_super_admin() OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'))));
CREATE FUNCTION public.calendar_settings_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.calendar_settings_updated_at() FROM PUBLIC, anon;
CREATE TRIGGER calendar_settings_timestamp BEFORE UPDATE ON public.tenant_calendar_settings
FOR EACH ROW EXECUTE FUNCTION public.calendar_settings_updated_at();