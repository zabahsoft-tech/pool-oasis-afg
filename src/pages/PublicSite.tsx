import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Waves } from "lucide-react";
import NotFound from "@/pages/NotFound";
import { SiteRenderer } from "@/features/site/SiteRenderer";
import type { Block, SiteContext } from "@/features/site/types";

export default function PublicSite() {
  const { handle = "", page } = useParams();
  const { t } = useTranslation();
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
  const ctx: SiteContext = { tenant: data.tenant, nav: data.nav ?? [], packages: data.packages ?? [], sessions: data.sessions ?? [], currentSlug: data.page.slug };
  return (
    <div className="relative">
      <div className="fixed bottom-4 end-4 z-50 rounded-full bg-background/90 shadow-lg backdrop-blur"><LanguageSwitcher /></div>
      <SiteRenderer blocks={(data.page.blocks ?? []) as Block[]} ctx={ctx} />
    </div>
  );
}
