
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS tax_id text,
  ADD COLUMN IF NOT EXISTS receipt_header text,
  ADD COLUMN IF NOT EXISTS receipt_footer text,
  ADD COLUMN IF NOT EXISTS brand_color text;

-- Public read of tenant branding for customer signup/portal pages.
DROP POLICY IF EXISTS tenants_select_public_branding ON public.tenants;
CREATE POLICY tenants_select_public_branding ON public.tenants
  FOR SELECT TO anon, authenticated
  USING (status = 'active');
GRANT SELECT ON public.tenants TO anon;

-- Storage policies for tenant-logos bucket (bucket created via tool).
DROP POLICY IF EXISTS "tenant_logos_public_read" ON storage.objects;
CREATE POLICY "tenant_logos_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'tenant-logos');

DROP POLICY IF EXISTS "tenant_logos_admin_write" ON storage.objects;
CREATE POLICY "tenant_logos_admin_write" ON storage.objects
  FOR ALL TO authenticated
  USING (
    bucket_id = 'tenant-logos'
    AND (storage.foldername(name))[1] = public.current_tenant_id()::text
    AND public.has_tenant_role('tenant_admin')
  )
  WITH CHECK (
    bucket_id = 'tenant-logos'
    AND (storage.foldername(name))[1] = public.current_tenant_id()::text
    AND public.has_tenant_role('tenant_admin')
  );
