ALTER FUNCTION public.archive_package(uuid) SECURITY INVOKER;
ALTER FUNCTION public.correct_pos_sale(uuid, text, jsonb, public.payment_method, integer) SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.protect_sale_update() FROM public, anon, authenticated, service_role;