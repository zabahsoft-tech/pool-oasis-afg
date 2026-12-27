ALTER FUNCTION public.help_assistant_status() SET SCHEMA private;
CREATE FUNCTION public.help_assistant_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$ SELECT private.help_assistant_status() $$;
REVOKE ALL ON FUNCTION public.help_assistant_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.help_assistant_status() TO anon,authenticated,service_role;
CREATE POLICY help_chunks_server ON public.help_chunks FOR ALL TO service_role USING(true) WITH CHECK(true);