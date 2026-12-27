CREATE POLICY help_imports_server ON public.help_imports FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE OR REPLACE FUNCTION private.help_validate() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_catalog AS $$
DECLARE j jsonb; e record; k text;
BEGIN
  IF NEW.slug IS NULL OR NEW.slug !~ '^[a-z0-9][a-z0-9-]{0,62}$' THEN RAISE EXCEPTION 'help_invalid_slug'; END IF;
  IF NEW.audience NOT IN ('public','super_admin') THEN RAISE EXCEPTION 'help_invalid_audience'; END IF;
  IF TG_TABLE_NAME = 'help_sections' THEN
    IF NOT private.help_langs_ok(NEW.title) OR NOT private.help_langs_ok(NEW.description) THEN RAISE EXCEPTION 'help_invalid_content'; END IF;
    FOR e IN SELECT value FROM jsonb_each(NEW.title) UNION ALL SELECT value FROM jsonb_each(NEW.description) LOOP
      IF jsonb_typeof(e.value) <> 'string' OR length(e.value #>> '{}') > 1200 THEN RAISE EXCEPTION 'help_invalid_content'; END IF;
    END LOOP;
  ELSE
    IF NOT private.help_langs_ok(NEW.draft) OR NOT private.help_langs_ok(NEW.published) THEN RAISE EXCEPTION 'help_invalid_content'; END IF;
    IF TG_TABLE_NAME = 'help_faqs' AND (NEW.category IS NULL OR NEW.category !~ '^[a-z0-9][a-z0-9-]{0,40}$') THEN RAISE EXCEPTION 'help_invalid_category'; END IF;
    FOREACH j IN ARRAY ARRAY[NEW.draft, NEW.published] LOOP
      IF j IS NOT NULL THEN
        FOR e IN SELECT value FROM jsonb_each(j) LOOP
          IF jsonb_typeof(e.value) <> 'object' THEN RAISE EXCEPTION 'help_invalid_content'; END IF;
          FOR k IN SELECT jsonb_object_keys(e.value) LOOP
            IF k NOT IN ('title','summary','body','question','answer') OR jsonb_typeof(e.value -> k) <> 'string' OR length(e.value ->> k) > (CASE WHEN k IN ('body','answer') THEN 80000 ELSE 1200 END) THEN RAISE EXCEPTION 'help_invalid_content'; END IF;
          END LOOP;
        END LOOP;
      END IF;
    END LOOP;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;