CREATE OR REPLACE FUNCTION private.help_publish(_kind text, _id uuid, _action text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
DECLARE d jsonb; key text := CASE WHEN _kind = 'faq' THEN 'question' ELSE 'title' END; body_key text := CASE WHEN _kind = 'faq' THEN 'answer' ELSE 'body' END; sl text; l text;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF _kind NOT IN ('article','faq') OR _action NOT IN ('publish','unpublish','discard') THEN RAISE EXCEPTION 'help_invalid_request'; END IF;
  IF _kind = 'article' THEN SELECT draft, slug INTO d, sl FROM public.help_articles WHERE id = _id FOR UPDATE;
  ELSE SELECT draft, slug INTO d, sl FROM public.help_faqs WHERE id = _id FOR UPDATE; END IF;
  IF sl IS NULL THEN RAISE EXCEPTION 'help_not_found'; END IF;
  IF _action = 'publish' THEN
    FOREACH l IN ARRAY ARRAY['en','fa-AF','ps'] LOOP
      IF nullif(btrim(d -> l ->> key), '') IS NULL OR nullif(btrim(d -> l ->> body_key), '') IS NULL THEN RAISE EXCEPTION 'help_empty_translation'; END IF;
    END LOOP;
  END IF;
  IF _kind = 'article' THEN
    UPDATE public.help_articles SET
      published = CASE _action WHEN 'publish' THEN draft WHEN 'unpublish' THEN NULL ELSE published END,
      published_at = CASE _action WHEN 'publish' THEN now() WHEN 'unpublish' THEN NULL ELSE published_at END,
      draft = CASE WHEN _action = 'discard' THEN coalesce(published, '{}'::jsonb) ELSE draft END
    WHERE id = _id;
  ELSE
    UPDATE public.help_faqs SET
      published = CASE _action WHEN 'publish' THEN draft WHEN 'unpublish' THEN NULL ELSE published END,
      published_at = CASE _action WHEN 'publish' THEN now() WHEN 'unpublish' THEN NULL ELSE published_at END,
      draft = CASE WHEN _action = 'discard' THEN coalesce(published, '{}'::jsonb) ELSE draft END
    WHERE id = _id;
  END IF;
  INSERT INTO public.audit_logs(tenant_id, user_id, action, module, details)
  VALUES (NULL, auth.uid(), 'help_' || _action, 'help_center', jsonb_build_object('kind', _kind, 'id', _id, 'slug', sl));
END $$;
REVOKE ALL ON FUNCTION private.help_langs_ok(jsonb), private.help_validate() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.help_langs_ok(jsonb), private.help_validate() TO authenticated, service_role;
COMMENT ON TABLE public.help_imports IS 'Server-only starting-content import archive; no frontend access.';