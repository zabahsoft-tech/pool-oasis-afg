DROP POLICY IF EXISTS "platform_settings public read" ON public.platform_settings;
CREATE POLICY "platform_settings super admin read" ON public.platform_settings
FOR SELECT TO authenticated
USING ((select public.is_super_admin()));
REVOKE SELECT ON public.platform_settings FROM anon;
GRANT SELECT ON public.platform_settings TO authenticated;

CREATE OR REPLACE FUNCTION public.get_public_branding()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'brand_name', brand_name,
    'brand_short_name', brand_short_name,
    'logo_url', logo_url,
    'logo_dark_url', logo_dark_url,
    'favicon_url', favicon_url,
    'og_image_url', og_image_url,
    'primary_color', primary_color
  ) FROM public.platform_settings WHERE id = 1;
$$;
REVOKE ALL ON FUNCTION public.get_public_branding() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_branding() TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "tenant_logos_public_read" ON storage.objects;
CREATE POLICY "tenant_logos_scoped_read" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'tenant-logos'
  AND (select auth.uid()) IS NOT NULL
  AND (
    (storage.foldername(name))[1] = (select public.current_tenant_id())::text
    OR (select public.is_super_admin())
  )
);

DROP POLICY IF EXISTS "landing-media public read" ON storage.objects;
CREATE POLICY "landing-media super admin read" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'landing-media'
  AND (select auth.uid()) IS NOT NULL
  AND (select public.is_super_admin())
);