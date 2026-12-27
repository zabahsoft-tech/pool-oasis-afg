CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE TABLE public.help_chunks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_kind text NOT NULL, source_id uuid NOT NULL, lang text NOT NULL, part integer NOT NULL, path text NOT NULL, audience text NOT NULL, title text NOT NULL, content text NOT NULL, revision text NOT NULL, embedding extensions.vector NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(source_kind,source_id,lang,part));
GRANT ALL ON public.help_chunks TO service_role;
ALTER TABLE public.help_chunks ENABLE ROW LEVEL SECURITY;
CREATE INDEX help_chunks_lang_idx ON public.help_chunks(lang);
CREATE TABLE public.help_assistant_settings (id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,UPDATE ON public.help_assistant_settings TO authenticated;
GRANT ALL ON public.help_assistant_settings TO service_role;
ALTER TABLE public.help_assistant_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY help_assistant_admin ON public.help_assistant_settings FOR ALL TO authenticated USING(public.is_super_admin()) WITH CHECK(public.is_super_admin());
INSERT INTO public.help_assistant_settings(id) VALUES(true);
CREATE FUNCTION public.help_assistant_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$ SELECT jsonb_build_object('enabled',coalesce((SELECT enabled FROM public.help_assistant_settings WHERE id),false),'chunks',CASE WHEN public.is_super_admin() THEN (SELECT count(*) FROM public.help_chunks) ELSE NULL END,'updated_at',CASE WHEN public.is_super_admin() THEN (SELECT max(updated_at) FROM public.help_chunks) ELSE NULL END) $$;
REVOKE ALL ON FUNCTION public.help_assistant_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.help_assistant_status() TO anon,authenticated,service_role;
CREATE FUNCTION public.help_index_sources(_lang text) RETURNS TABLE(kind text,id uuid,path text,audience text,title text,body text,revision text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_catalog AS $$
 SELECT 'article',a.id,'/docs/'||s.slug||'/'||a.slug, CASE WHEN s.audience='super_admin' THEN 'super_admin' ELSE a.audience END,a.published->_lang->>'title',coalesce(a.published->_lang->>'summary','')||E'\n'||coalesce(a.published->_lang->>'body',''),md5(a.published::text||a.slug||a.audience||s.slug||s.audience||s.is_published::text)
 FROM public.help_articles a JOIN public.help_sections s ON s.id=a.section_id WHERE a.published IS NOT NULL AND s.is_published AND a.published->_lang->>'title' IS NOT NULL
 UNION ALL SELECT 'faq',f.id,'/docs/faq#'||f.slug,f.audience,f.published->_lang->>'question',f.published->_lang->>'answer',md5(f.published::text||f.slug||f.audience) FROM public.help_faqs f WHERE f.published IS NOT NULL AND f.published->_lang->>'question' IS NOT NULL $$;
REVOKE ALL ON FUNCTION public.help_index_sources(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.help_index_sources(text) TO service_role;
CREATE FUNCTION public.help_store_chunks(_lang text,_rows jsonb) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions,pg_catalog AS $$ DECLARE n integer; BEGIN
 INSERT INTO public.help_chunks(source_kind,source_id,lang,part,path,audience,title,content,revision,embedding)
 SELECT r.kind,r.id,_lang,r.part,s.path,s.audience,s.title,r.content,r.revision,r.embedding::extensions.vector FROM jsonb_to_recordset(_rows) AS r(kind text,id uuid,part integer,content text,revision text,embedding text) JOIN public.help_index_sources(_lang) s ON s.kind=r.kind AND s.id=r.id AND s.revision=r.revision
 ON CONFLICT(source_kind,source_id,lang,part) DO UPDATE SET content=excluded.content,revision=excluded.revision,embedding=excluded.embedding,path=excluded.path,audience=excluded.audience,title=excluded.title,updated_at=now(); GET DIAGNOSTICS n=ROW_COUNT; RETURN n; END $$;
REVOKE ALL ON FUNCTION public.help_store_chunks(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.help_store_chunks(text,jsonb) TO service_role;
CREATE FUNCTION public.match_help_chunks(_embedding text,_lang text,_admin boolean DEFAULT false,_k integer DEFAULT 6) RETURNS TABLE(path text,title text,content text,score double precision) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,extensions,pg_catalog AS $$ SELECT c.path,c.title,c.content,1-(c.embedding OPERATOR(extensions.<=>) _embedding::extensions.vector) AS score FROM public.help_chunks c JOIN public.help_index_sources(_lang) s ON s.kind=c.source_kind AND s.id=c.source_id AND s.revision=c.revision WHERE c.lang=_lang AND (_admin OR c.audience='public') ORDER BY c.embedding OPERATOR(extensions.<=>) _embedding::extensions.vector LIMIT least(greatest(_k,1),10) $$;
REVOKE ALL ON FUNCTION public.match_help_chunks(text,text,boolean,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.match_help_chunks(text,text,boolean,integer) TO service_role;
CREATE FUNCTION private.invalidate_help_chunks() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_catalog AS $$ BEGIN IF TG_TABLE_NAME='help_sections' THEN DELETE FROM public.help_chunks WHERE source_kind='article' AND source_id IN (SELECT id FROM public.help_articles WHERE section_id=OLD.id); ELSE DELETE FROM public.help_chunks WHERE source_kind=CASE WHEN TG_TABLE_NAME='help_articles' THEN 'article' ELSE 'faq' END AND source_id=OLD.id; END IF; RETURN coalesce(NEW,OLD); END $$;
CREATE TRIGGER help_articles_index_invalidate AFTER UPDATE OF published,slug,audience,section_id OR DELETE ON public.help_articles FOR EACH ROW EXECUTE FUNCTION private.invalidate_help_chunks();
CREATE TRIGGER help_faqs_index_invalidate AFTER UPDATE OF published,slug,audience OR DELETE ON public.help_faqs FOR EACH ROW EXECUTE FUNCTION private.invalidate_help_chunks();
CREATE TRIGGER help_sections_index_invalidate BEFORE UPDATE OF slug,audience,is_published OR DELETE ON public.help_sections FOR EACH ROW EXECUTE FUNCTION private.invalidate_help_chunks();
CREATE FUNCTION private.help_settings_stamp() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER help_settings_stamp BEFORE UPDATE ON public.help_assistant_settings FOR EACH ROW EXECUTE FUNCTION private.help_settings_stamp();