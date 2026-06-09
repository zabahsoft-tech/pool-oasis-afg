
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  maintenance_on boolean NOT NULL DEFAULT false,
  maintenance_title text,
  maintenance_message text,
  maintenance_eta timestamptz,
  maintenance_tenant_ids uuid[] NOT NULL DEFAULT '{}',
  allow_customer_portal boolean NOT NULL DEFAULT false,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.platform_settings TO anon, authenticated;
GRANT ALL ON public.platform_settings TO service_role;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_settings public read" ON public.platform_settings;
CREATE POLICY "platform_settings public read" ON public.platform_settings FOR SELECT USING (true);

INSERT INTO public.platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_maintenance_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.platform_settings%ROWTYPE;
  is_super boolean := false;
  my_tenant uuid;
  is_customer boolean := false;
  applies boolean := false;
BEGIN
  SELECT * INTO s FROM public.platform_settings WHERE id = 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('maintenance_on', false, 'applies_to_me', false);
  END IF;

  IF auth.uid() IS NOT NULL THEN
    is_super := public.is_super_admin();
    my_tenant := public.current_tenant_id();
    is_customer := EXISTS (
      SELECT 1 FROM public.user_roles
       WHERE user_id = auth.uid() AND role = 'customer'
    ) AND NOT EXISTS (
      SELECT 1 FROM public.user_roles
       WHERE user_id = auth.uid()
         AND role IN ('tenant_admin','receptionist','shopkeeper','super_admin')
    );
  END IF;

  IF s.maintenance_on AND NOT is_super THEN
    IF s.allow_customer_portal AND is_customer THEN
      applies := false;
    ELSIF cardinality(s.maintenance_tenant_ids) = 0 THEN
      applies := true;
    ELSIF my_tenant IS NOT NULL AND my_tenant = ANY(s.maintenance_tenant_ids) THEN
      applies := true;
    ELSE
      applies := false;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'maintenance_on', s.maintenance_on,
    'title', s.maintenance_title,
    'message', s.maintenance_message,
    'eta', s.maintenance_eta,
    'tenant_ids', to_jsonb(s.maintenance_tenant_ids),
    'allow_customer_portal', s.allow_customer_portal,
    'updated_at', s.updated_at,
    'applies_to_me', applies,
    'is_super_admin', is_super
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_maintenance_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_maintenance_status() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_maintenance(
  _on boolean,
  _title text,
  _message text,
  _eta timestamptz,
  _tenant_ids uuid[],
  _allow_customer_portal boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;

  UPDATE public.platform_settings
     SET maintenance_on = coalesce(_on, false),
         maintenance_title = nullif(_title,''),
         maintenance_message = nullif(_message,''),
         maintenance_eta = _eta,
         maintenance_tenant_ids = coalesce(_tenant_ids, '{}'::uuid[]),
         allow_customer_portal = coalesce(_allow_customer_portal, false),
         updated_by = auth.uid(),
         updated_at = now()
   WHERE id = 1;

  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (null, auth.uid(), CASE WHEN _on THEN 'maintenance_on' ELSE 'maintenance_off' END,
          'platform_settings',
          jsonb_build_object('on', _on, 'title', _title, 'message', _message,
                             'eta', _eta, 'tenant_ids', to_jsonb(_tenant_ids),
                             'allow_customer_portal', _allow_customer_portal));

  SELECT public.get_maintenance_status() INTO result;
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.set_maintenance(boolean, text, text, timestamptz, uuid[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_maintenance(boolean, text, text, timestamptz, uuid[], boolean) TO authenticated;
