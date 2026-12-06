ALTER FUNCTION public.customer_deletion_preview(uuid) SECURITY INVOKER;
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.customer_deletion_preview(uuid)'::regprocedure) INTO definition;
 definition := replace(definition, 'WITH counts AS', 'IF NOT public.can_view_accounting(c.tenant_id) THEN RAISE EXCEPTION ''permission_denied''; END IF; WITH counts AS');
 EXECUTE definition;
END $$;