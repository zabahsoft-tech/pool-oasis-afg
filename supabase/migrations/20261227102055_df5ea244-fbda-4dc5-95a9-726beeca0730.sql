REVOKE ALL ON public.help_chunks FROM anon,authenticated;
REVOKE ALL ON public.help_assistant_settings FROM anon,authenticated;
GRANT SELECT,UPDATE ON public.help_assistant_settings TO authenticated;
GRANT ALL ON public.help_chunks,public.help_assistant_settings TO service_role;