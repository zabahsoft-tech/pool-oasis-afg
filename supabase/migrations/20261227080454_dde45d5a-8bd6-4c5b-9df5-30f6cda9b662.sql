CREATE TABLE public.help_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  icon text NOT NULL DEFAULT 'BookOpen',
  position integer NOT NULL DEFAULT 0,
  audience text NOT NULL DEFAULT 'public',
  title jsonb NOT NULL DEFAULT '{}'::jsonb,
  description jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.help_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.help_sections(id) ON DELETE CASCADE,
  slug text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  audience text NOT NULL DEFAULT 'public',
  draft jsonb NOT NULL DEFAULT '{}'::jsonb,
  published jsonb,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (section_id, slug)
);
CREATE INDEX help_articles_section_idx ON public.help_articles (section_id, position);
CREATE TABLE public.help_faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL DEFAULT 'general',
  slug text NOT NULL UNIQUE,
  position integer NOT NULL DEFAULT 0,
  audience text NOT NULL DEFAULT 'public',
  draft jsonb NOT NULL DEFAULT '{}'::jsonb,
  published jsonb,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX help_faqs_category_idx ON public.help_faqs (category, position);
CREATE TABLE public.help_imports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  lang text NOT NULL,
  doc text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.help_sections, public.help_articles, public.help_faqs TO authenticated;
GRANT ALL ON public.help_sections, public.help_articles, public.help_faqs, public.help_imports TO service_role;

ALTER TABLE public.help_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.help_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.help_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.help_imports ENABLE ROW LEVEL SECURITY;

CREATE POLICY help_sections_admin ON public.help_sections FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY help_articles_admin ON public.help_articles FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY help_faqs_admin ON public.help_faqs FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE OR REPLACE FUNCTION private.help_langs_ok(_j jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public, pg_catalog AS $$
  SELECT _j IS NULL OR (jsonb_typeof(_j) = 'object'
    AND octet_length(_j::text) <= 300000
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(_j) e WHERE e.key NOT IN ('en','fa-AF','ps') OR jsonb_typeof(e.value) NOT IN ('object','string')));
$$;

CREATE OR REPLACE FUNCTION private.help_validate() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_catalog AS $$
BEGIN
  IF NEW.slug IS NULL OR NEW.slug !~ '^[a-z0-9][a-z0-9-]{0,62}$' THEN RAISE EXCEPTION 'help_invalid_slug'; END IF;
  IF NEW.audience NOT IN ('public','super_admin') THEN RAISE EXCEPTION 'help_invalid_audience'; END IF;
  IF TG_TABLE_NAME = 'help_sections' THEN
    IF NOT private.help_langs_ok(NEW.title) OR NOT private.help_langs_ok(NEW.description) THEN RAISE EXCEPTION 'help_invalid_content'; END IF;
  ELSE
    IF NOT private.help_langs_ok(NEW.draft) OR NOT private.help_langs_ok(NEW.published) THEN RAISE EXCEPTION 'help_invalid_content'; END IF;
    IF TG_TABLE_NAME = 'help_faqs' AND (NEW.category IS NULL OR NEW.category !~ '^[a-z0-9][a-z0-9-]{0,40}$') THEN RAISE EXCEPTION 'help_invalid_category'; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER help_sections_validate BEFORE INSERT OR UPDATE ON public.help_sections FOR EACH ROW EXECUTE FUNCTION private.help_validate();
CREATE TRIGGER help_articles_validate BEFORE INSERT OR UPDATE ON public.help_articles FOR EACH ROW EXECUTE FUNCTION private.help_validate();
CREATE TRIGGER help_faqs_validate BEFORE INSERT OR UPDATE ON public.help_faqs FOR EACH ROW EXECUTE FUNCTION private.help_validate();

-- Starting-content loader: one text document per language.
CREATE OR REPLACE FUNCTION private.help_import_item(_lang text, _kind text, _head text, _body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
DECLARE
  parts text[] := string_to_array(_head, ' | ');
  path text := btrim(parts[1]);
  a text := split_part(path, '/', 1);
  b text := split_part(path, '/', 2);
  t text := btrim(coalesce(parts[2], ''));
  s text := btrim(coalesce(array_to_string(parts[3:], ' | '), ''));
  body text := btrim(_body, E' \n\t');
  sid uuid;
  c jsonb;
BEGIN
  IF t = '' OR b = '' THEN RAISE EXCEPTION 'help_import_bad_head: %', _head; END IF;
  IF _kind = 'article' THEN
    SELECT id INTO sid FROM public.help_sections WHERE slug = a;
    IF sid IS NULL THEN RAISE EXCEPTION 'help_import_unknown_section: %', a; END IF;
    c := jsonb_build_object(_lang, jsonb_build_object('title', t, 'summary', s, 'body', body));
    INSERT INTO public.help_articles(section_id, slug, position, draft, published, published_at)
    VALUES (sid, b, (SELECT coalesce(max(position), 0) + 1 FROM public.help_articles WHERE section_id = sid), c, c, now())
    ON CONFLICT (section_id, slug) DO UPDATE
      SET draft = public.help_articles.draft || EXCLUDED.draft,
          published = coalesce(public.help_articles.published, '{}'::jsonb) || EXCLUDED.published,
          published_at = now();
  ELSE
    c := jsonb_build_object(_lang, jsonb_build_object('question', t, 'answer', body));
    INSERT INTO public.help_faqs(category, slug, position, draft, published, published_at)
    VALUES (a, b, (SELECT coalesce(max(position), 0) + 1 FROM public.help_faqs WHERE category = a), c, c, now())
    ON CONFLICT (slug) DO UPDATE
      SET draft = public.help_faqs.draft || EXCLUDED.draft,
          published = coalesce(public.help_faqs.published, '{}'::jsonb) || EXCLUDED.published,
          published_at = now();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION private.help_import() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
DECLARE ln text; kind text; head text; body text := '';
BEGIN
  IF NEW.lang NOT IN ('en','fa-AF','ps') THEN RAISE EXCEPTION 'help_import_bad_lang'; END IF;
  FOREACH ln IN ARRAY string_to_array(replace(NEW.doc, E'\r', ''), E'\n') LOOP
    IF ln LIKE '--- %' OR ln LIKE '??? %' THEN
      IF head IS NOT NULL THEN PERFORM private.help_import_item(NEW.lang, kind, head, body); END IF;
      kind := CASE WHEN ln LIKE '--- %' THEN 'article' ELSE 'faq' END;
      head := substr(ln, 5);
      body := '';
    ELSIF head IS NOT NULL THEN
      body := body || ln || E'\n';
    END IF;
  END LOOP;
  IF head IS NOT NULL THEN PERFORM private.help_import_item(NEW.lang, kind, head, body); END IF;
  NEW.doc := left(NEW.doc, 200);
  RETURN NEW;
END $$;
CREATE TRIGGER help_imports_parse BEFORE INSERT ON public.help_imports FOR EACH ROW EXECUTE FUNCTION private.help_import();

-- Public read: published content only, one language.
CREATE OR REPLACE FUNCTION private.get_help_center(_lang text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_catalog AS $$
  WITH v AS (
    SELECT CASE WHEN _lang IN ('fa','fa-AF') THEN 'fa-AF' WHEN _lang = 'ps' THEN 'ps' ELSE 'en' END AS l,
           coalesce(public.is_super_admin(), false) AS adm
  ), secs AS (
    SELECT s.* FROM public.help_sections s, v WHERE s.is_published AND (s.audience = 'public' OR v.adm)
  ), arts AS (
    SELECT a.id, s.slug AS section, a.slug, a.audience, a.position, s.position AS sp, a.published_at,
           coalesce(CASE WHEN nullif(a.published -> v.l ->> 'title', '') IS NOT NULL THEN a.published -> v.l END, a.published -> 'en') AS c
    FROM public.help_articles a JOIN secs s ON s.id = a.section_id, v
    WHERE a.published IS NOT NULL AND (a.audience = 'public' OR v.adm)
  ), fq AS (
    SELECT f.id, f.category, f.slug, f.position,
           coalesce(CASE WHEN nullif(f.published -> v.l ->> 'question', '') IS NOT NULL THEN f.published -> v.l END, f.published -> 'en') AS c
    FROM public.help_faqs f, v
    WHERE f.published IS NOT NULL AND (f.audience = 'public' OR v.adm)
  )
  SELECT jsonb_build_object(
    'sections', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'slug', s.slug, 'icon', s.icon, 'audience', s.audience,
        'title', coalesce(nullif(s.title ->> v.l, ''), s.title ->> 'en', s.slug),
        'description', coalesce(nullif(s.description ->> v.l, ''), s.description ->> 'en', '')
      ) ORDER BY s.position, s.slug) FROM secs s, v), '[]'::jsonb),
    'articles', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', a.id, 'section', a.section, 'slug', a.slug, 'audience', a.audience, 'updated_at', a.published_at,
        'title', a.c ->> 'title', 'summary', coalesce(a.c ->> 'summary', ''), 'body', coalesce(a.c ->> 'body', '')
      ) ORDER BY a.sp, a.position, a.slug) FROM arts a WHERE nullif(a.c ->> 'title', '') IS NOT NULL), '[]'::jsonb),
    'faqs', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', f.id, 'category', f.category, 'slug', f.slug,
        'question', f.c ->> 'question', 'answer', coalesce(f.c ->> 'answer', '')
      ) ORDER BY f.category, f.position, f.slug) FROM fq f WHERE nullif(f.c ->> 'question', '') IS NOT NULL), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION private.get_help_center(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.get_help_center(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_help_center(_lang text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public, pg_catalog AS $$ SELECT private.get_help_center(_lang); $$;
REVOKE ALL ON FUNCTION public.get_help_center(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_help_center(text) TO anon, authenticated, service_role;

-- Publish / unpublish / discard draft (super admin only, recorded).
CREATE OR REPLACE FUNCTION private.help_publish(_kind text, _id uuid, _action text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
DECLARE d jsonb; key text := CASE WHEN _kind = 'faq' THEN 'question' ELSE 'title' END; sl text;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF _kind NOT IN ('article','faq') OR _action NOT IN ('publish','unpublish','discard') THEN RAISE EXCEPTION 'help_invalid_request'; END IF;
  IF _kind = 'article' THEN SELECT draft, slug INTO d, sl FROM public.help_articles WHERE id = _id FOR UPDATE;
  ELSE SELECT draft, slug INTO d, sl FROM public.help_faqs WHERE id = _id FOR UPDATE; END IF;
  IF sl IS NULL THEN RAISE EXCEPTION 'help_not_found'; END IF;
  IF _action = 'publish' AND NOT EXISTS (SELECT 1 FROM jsonb_each(d) e WHERE nullif(btrim(e.value ->> key), '') IS NOT NULL) THEN
    RAISE EXCEPTION 'help_empty';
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
REVOKE ALL ON FUNCTION private.help_publish(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.help_publish(text, uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.help_publish(_kind text, _id uuid, _action text) RETURNS void
LANGUAGE sql SET search_path = public, pg_catalog AS $$ SELECT private.help_publish(_kind, _id, _action); $$;
REVOKE ALL ON FUNCTION public.help_publish(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.help_publish(text, uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.help_import_item(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.help_import() FROM PUBLIC;

INSERT INTO public.help_sections (slug, icon, position, audience, title, description) VALUES
 ('start','Rocket',1,'public','{"en":"Getting started","fa-AF":"شروع کار","ps":"پیل"}','{"en":"Create your pool, sign in and learn the basics.","fa-AF":"استخر خود را بسازید، وارد شوید و اصول کار را بیاموزید.","ps":"خپل حوض جوړ کړئ، ننوځئ او اساسات زده کړئ."}'),
 ('front-desk','ConciergeBell',2,'public','{"en":"Front desk","fa-AF":"پذیرش","ps":"هرکلی مېز"}','{"en":"Customers, entrance and exit, keys, lockers, sessions and rentals.","fa-AF":"مشتریان، ورود و خروج، کلیدها، کمدها، نوبت‌ها و کرایهٔ وسایل.","ps":"پېرودونکي، ننوتل او وتل، کلیلي، کمدونه، غونډې او کرایه."}'),
 ('sales','ShoppingCart',3,'public','{"en":"Sales and shifts","fa-AF":"فروش و شیفت‌ها","ps":"پلور او شفټونه"}','{"en":"POS, discounts, payments, corrections and cash shifts.","fa-AF":"صندوق فروش، تخفیف‌ها، پرداخت‌ها، اصلاح فروش و شیفت‌های نقدی.","ps":"د پلور صندوق، تخفیفونه، تادیات، سمونې او نغدي شفټونه."}'),
 ('memberships','BadgeCheck',4,'public','{"en":"Packages and memberships","fa-AF":"بسته‌ها و عضویت‌ها","ps":"بستې او غړیتوبونه"}','{"en":"Create packages, sell memberships and use them at the entrance.","fa-AF":"بسته بسازید، عضویت بفروشید و در ورودی از آن استفاده کنید.","ps":"بستې جوړې کړئ، غړیتوب وپلورئ او په ننوتلو کې یې وکاروئ."}'),
 ('stock','Package',5,'public','{"en":"Stock and suppliers","fa-AF":"موجودی و تأمین‌کنندگان","ps":"زېرمه او عرضه کوونکي"}','{"en":"Products, receiving stock, low-stock warnings and supplier debts.","fa-AF":"اجناس، دریافت جنس، هشدار کمبود و قرض تأمین‌کنندگان.","ps":"توکي، د جنس رارسېدل، د کمښت خبرتیا او د عرضه کوونکو پورونه."}'),
 ('money','Wallet',6,'public','{"en":"Money and reports","fa-AF":"پول و گزارش‌ها","ps":"پیسې او راپورونه"}','{"en":"Expenses, cash on hand, accounts, partners, accounting and reports.","fa-AF":"مصارف، پول نقد موجود، حساب‌ها، شرکا، حسابداری و گزارش‌ها.","ps":"مصارف، شته نغدې، حسابونه، شریکان، حساب‌داري او راپورونه."}'),
 ('staff','Users',7,'public','{"en":"Staff and HR","fa-AF":"کارمندان و منابع بشری","ps":"کارکوونکي او بشري سرچینې"}','{"en":"Staff accounts, schedules, attendance, leave, salaries and payroll.","fa-AF":"حساب کارمندان، تقسیم اوقات، حاضری، رخصتی، معاش و معاشات.","ps":"د کارکوونکو حسابونه، مهالوېش، حاضري، رخصتي، معاش او معاشونه."}'),
 ('online','Globe',8,'public','{"en":"Your pool online","fa-AF":"استخر شما در انترنت","ps":"ستاسو حوض په انټرنېټ کې"}','{"en":"Pool website, customer sign-up, announcements and notifications.","fa-AF":"وب‌سایت استخر، ثبت‌نام مشتری، اطلاعیه‌ها و اعلان‌ها.","ps":"د حوض وېب‌سایټ، د پېرودونکي نوم‌لیکنه، اعلانونه او خبرتیاوې."}'),
 ('settings','Settings',9,'public','{"en":"Settings and billing","fa-AF":"تنظیمات و صورت‌حساب","ps":"تنظیمات او بیلینګ"}','{"en":"Pool settings, printed documents, plans, wallet and support.","fa-AF":"تنظیمات استخر، اسناد چاپی، پلان‌ها، کیف پول و پشتیبانی.","ps":"د حوض تنظیمات، چاپي اسناد، پلانونه، والیټ او ملاتړ."}'),
 ('customers','Smile',10,'public','{"en":"For customers","fa-AF":"برای مشتریان","ps":"د پېرودونکو لپاره"}','{"en":"Sign up, book a session and follow your memberships and visits.","fa-AF":"ثبت‌نام کنید، نوبت بگیرید و عضویت‌ها و بازدیدهای خود را ببینید.","ps":"نوم ولیکئ، غونډه ونیسئ او خپل غړیتوبونه او لیدنې وګورئ."}'),
 ('troubleshooting','LifeBuoy',11,'public','{"en":"Troubleshooting","fa-AF":"رفع مشکل","ps":"د ستونزو حل"}','{"en":"Errors, offline use, phone numbers and common blockers.","fa-AF":"خطاها، کار بدون انترنت، شماره تلفن و موانع رایج.","ps":"تېروتنې، له انټرنېټ پرته کار، د تلیفون شمېرې او عام خنډونه."}'),
 ('platform','Crown',12,'super_admin','{"en":"Platform admin","fa-AF":"مدیریت پلتفرم","ps":"د پلېټفارم مدیریت"}','{"en":"For super admins: pools, plans, payments, website and this help center.","fa-AF":"برای مدیر کل: استخرها، پلان‌ها، پرداخت‌ها، وب‌سایت و همین مرکز راهنما.","ps":"د سوپر اډمن لپاره: حوضونه، پلانونه، تادیات، وېب‌سایټ او همدا د مرستې مرکز."}');