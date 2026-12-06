CREATE OR REPLACE FUNCTION public.prevent_duplicate_active_package()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.packages p
    WHERE p.id = new.package_id AND p.tenant_id = new.tenant_id AND p.active = true
  ) THEN RAISE EXCEPTION 'package_not_available'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.memberships m
    WHERE m.customer_id = new.customer_id AND m.package_id = new.package_id
      AND m.status = 'active' AND m.id <> new.id
      AND (m.expires_at IS NULL OR m.expires_at > now())
      AND (m.entries_total IS NULL OR m.entries_used < m.entries_total)
  ) THEN RAISE EXCEPTION 'package_already_active'; END IF;
  RETURN new;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_duplicate_active_package() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_sale_item() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_sale_void() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_void_stock_movement() FROM public, anon, authenticated;