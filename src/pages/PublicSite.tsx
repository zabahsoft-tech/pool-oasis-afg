import { useEffect, useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Waves, MessageCircle, Phone } from "lucide-react";
import { fromI18n, readSettings, socialUrl, toI18n, type SiteLang } from "@/features/site/i18n";
import NotFound from "@/pages/NotFound";
import { SiteRenderer } from "@/features/site/SiteRenderer";
import type { Block, SiteContext } from "@/features/site/types";

export default function PublicSite() {
  const { handle = "", page } = useParams();
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const isHandle = handle.startsWith("@");
  const username = handle.slice(1);
  const { data, isLoading } = useQuery({
    queryKey: ["public-site", username, page ?? ""],
    enabled: isHandle,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("public-site", { body: { action: "get", username, page: page ?? null } });
      if (error) return null;
      return data as any;
    },
  });

  useEffect(() => {
    if (!data?.page) return;
    const prev = document.title;
    document.title = data.page.seo_title || `${data.page.title} · ${data.tenant.name}`;
    const meta = document.querySelector('meta[name="description"]');
    const prevDesc = meta?.getAttribute("content");
    if (meta && data.page.seo_description) meta.setAttribute("content", data.page.seo_description);
    return () => { document.title = prev; if (meta && prevDesc) meta.setAttribute("content", prevDesc); };
  }, [data]);

  const settings = useMemo(() => readSettings(data?.theme), [data?.theme]);
  const current = fromI18n(i18n.language);
  const lang: SiteLang = settings.languages.includes(current) ? current : settings.default_lang;
  useEffect(() => {
    if (!data?.tenant) return;
    const key = `site-lang-${username}`;
    const q = params.get("lang") as SiteLang | null;
    const saved = localStorage.getItem(key) as SiteLang | null;
    const want = [q, saved].find((l) => l && settings.languages.includes(l)) ?? (settings.languages.includes(current) ? current : settings.default_lang);
    if (want !== current) i18n.changeLanguage(toI18n(want));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.tenant, settings]);
  const setLang = (l: SiteLang) => { localStorage.setItem(`site-lang-${username}`, l); i18n.changeLanguage(toI18n(l)); };

  if (!isHandle) return <NotFound />;
  if (isLoading) return <div className="space-y-4 p-6"><Skeleton className="h-16 w-full" /><Skeleton className="h-96 w-full" /><Skeleton className="h-40 w-full" /></div>;
  if (!data || data.notfound) return <NotFound />;
  if (data.unpublished) return (
    <main className="grid min-h-screen place-items-center bg-background p-6 text-center">
      <div><Waves className="mx-auto h-12 w-12 text-primary" /><h1 className="mt-4 text-2xl font-bold">{data.tenant.name}</h1>
        <p className="mt-2 text-muted-foreground"><bdi>@{data.tenant.username}</bdi> · {t("site.public.comingSoon")}</p>
        <Button asChild variant="outline" className="mt-6"><Link to="/">{t("common.back", "Back")}</Link></Button></div>
    </main>
  );
  const ctx: SiteContext = { tenant: data.tenant, nav: data.nav ?? [], packages: data.packages ?? [], sessions: data.sessions ?? [], currentSlug: data.page.slug, lang, languages: settings.languages, onLang: setLang, socials: settings.socials };
  const blocks = (data.page.blocks ?? []) as Block[];
  const hasNav = blocks.some((b) => b.type.startsWith("nav_"));
  const wa = socialUrl("whatsapp", settings.socials.whatsapp || data.tenant.phone);
  const tel = String(data.tenant.phone || "").replace(/[^\d+]/g, "");
  const floatHref = settings.floating === "whatsapp" ? wa : settings.floating === "call" && tel ? `tel:${tel}` : null;
  return (
    <div className="relative">
      {!hasNav && settings.languages.length > 1 && <div className="fixed top-4 end-4 z-50 rounded-full bg-background/90 shadow-lg backdrop-blur"><LanguageSwitcher /></div>}
      <SiteRenderer blocks={blocks} ctx={ctx} lang={lang} mainLang={settings.default_lang} />
      {floatHref && <a href={floatHref} target={floatHref.startsWith("http") ? "_blank" : undefined} rel="noreferrer" aria-label={settings.floating === "whatsapp" ? "WhatsApp" : t("site.public.call")}
        className="fixed bottom-20 end-4 z-50 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-xl transition hover:scale-105 md:bottom-6">
        {settings.floating === "whatsapp" ? <MessageCircle className="h-6 w-6" /> : <Phone className="h-6 w-6" />}</a>}
    </div>
  );
}
