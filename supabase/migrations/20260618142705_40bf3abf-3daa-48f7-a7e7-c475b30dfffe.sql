
ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS brand_name text,
  ADD COLUMN IF NOT EXISTS brand_short_name text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS logo_dark_url text,
  ADD COLUMN IF NOT EXISTS favicon_url text,
  ADD COLUMN IF NOT EXISTS og_image_url text,
  ADD COLUMN IF NOT EXISTS primary_color text,
  ADD COLUMN IF NOT EXISTS support_email text,
  ADD COLUMN IF NOT EXISTS support_phone text;

CREATE OR REPLACE FUNCTION public.set_branding(
  _brand_name text,
  _brand_short_name text,
  _logo_url text,
  _logo_dark_url text,
  _favicon_url text,
  _og_image_url text,
  _primary_color text,
  _support_email text,
  _support_phone text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.platform_settings
     SET brand_name        = nullif(_brand_name,''),
         brand_short_name  = nullif(_brand_short_name,''),
         logo_url          = nullif(_logo_url,''),
         logo_dark_url     = nullif(_logo_dark_url,''),
         favicon_url       = nullif(_favicon_url,''),
         og_image_url      = nullif(_og_image_url,''),
         primary_color     = nullif(_primary_color,''),
         support_email     = nullif(_support_email,''),
         support_phone     = nullif(_support_phone,''),
         updated_by        = auth.uid(),
         updated_at        = now()
   WHERE id = 1;
END;
$$;

REVOKE ALL ON FUNCTION public.set_branding(text,text,text,text,text,text,text,text,text) FROM public;
GRANT EXECUTE ON FUNCTION public.set_branding(text,text,text,text,text,text,text,text,text) TO authenticated;
