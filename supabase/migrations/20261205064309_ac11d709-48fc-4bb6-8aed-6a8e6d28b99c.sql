REVOKE EXECUTE ON FUNCTION public.can_view_accounting(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.can_manage_accounting(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_accounting(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_accounting(uuid) TO service_role;