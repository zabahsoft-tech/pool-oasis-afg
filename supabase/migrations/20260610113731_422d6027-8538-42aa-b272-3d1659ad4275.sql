
CREATE TABLE public.landing_content (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  draft JSONB NOT NULL DEFAULT '{}'::jsonb,
  published JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_at TIMESTAMPTZ,
  published_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.landing_content TO anon, authenticated;
GRANT ALL ON public.landing_content TO service_role;

ALTER TABLE public.landing_content ENABLE ROW LEVEL SECURITY;

-- Only super admins can read the row directly (gives them draft access).
CREATE POLICY "super admins read landing_content"
  ON public.landing_content FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'));

-- Insert/update only super admin (also via RPC, but locked anyway)
CREATE POLICY "super admins write landing_content"
  ON public.landing_content FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

INSERT INTO public.landing_content (id, draft, published) VALUES (1, '{}'::jsonb, '{}'::jsonb)
  ON CONFLICT (id) DO NOTHING;

-- Public RPC: returns only the published JSON for anyone (visitors).
CREATE OR REPLACE FUNCTION public.get_landing_published()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(published, '{}'::jsonb) FROM public.landing_content WHERE id = 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_landing_published() TO anon, authenticated;

-- Super-admin RPC: save draft.
CREATE OR REPLACE FUNCTION public.save_landing_draft(_draft JSONB)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.landing_content
    SET draft = _draft, updated_at = now()
    WHERE id = 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_landing_draft(JSONB) TO authenticated;

-- Super-admin RPC: publish current draft.
CREATE OR REPLACE FUNCTION public.publish_landing()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.landing_content
    SET published = draft,
        published_at = now(),
        published_by = auth.uid()
    WHERE id = 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.publish_landing() TO authenticated;

-- Super-admin RPC: revert draft to last published.
CREATE OR REPLACE FUNCTION public.revert_landing_draft()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.landing_content
    SET draft = published, updated_at = now()
    WHERE id = 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.revert_landing_draft() TO authenticated;
