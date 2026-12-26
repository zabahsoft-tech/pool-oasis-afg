import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { Check, Minus, ArrowRight, Waves, Building2, Wallet, ShieldCheck } from "lucide-react";
import { isPaidCatalogPlan } from "@/lib/planCatalog";
import { priceForPeriod, type Plan, type BillingPeriod } from "@/lib/billing";
import { publicPlanFeatures, PUBLIC_FEATURE_KEYS } from "@/lib/publicPlanFeatures";

export function Pricing({ data, lang, detailed = false }: { data: LandingContent["pricing"]; lang: string; detailed?: boolean }) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<BillingPeriod>("monthly");
  const { data: plans = [], isLoading, error, refetch } = useQuery<Plan[]>({
    queryKey: ["public-pricing-plans"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans")
        .select("id,name,monthly_fee,annual_free_months,customer_cap,staff_cap,features,code")
        .is("archived_at", null).order("monthly_fee");
      if (error) throw error;
      return ((data ?? []) as Plan[]).filter(isPaidCatalogPlan);
    },
    enabled: data.enabled,
    staleTime: 30_000,
  });
  if (!data.enabled) return null;
  const visible = data.visiblePlanIds.length
    ? data.visiblePlanIds.map((id) => plans.find((p) => p.id === id)).filter((p): p is Plan => !!p)
    : plans;
  const highlightedId = data.highlightedPlanId || visible.find((p) => p.code === "pro")?.id;
  const capText = (cap: number | null, kind: "staff" | "customers") => cap === null
    ? t(`publicPricing.unlimited${kind === "staff" ? "Staff" : "Customers"}`)
    : t(`publicPricing.${kind}`, { count: cap, amount: cap.toLocaleString(lang) });
  const compareKeys = PUBLIC_FEATURE_KEYS.filter((key) => visible.some((p) => typeof p.features?.[key] === "boolean"));

  return (
    <section id="pricing" className={`relative max-w-6xl mx-auto px-6 ${detailed ? "pb-16" : "py-16"}`}>
      {!detailed && <div className="text-center max-w-2xl mx-auto">
        <h2 className="font-display text-3xl md:text-4xl font-bold">{pickText(data.title, lang)}</h2>
        <p className="mt-3 text-muted-foreground">{pickText(data.subtitle, lang)}</p>
      </div>}
      <div className="flex justify-center mt-4 mb-10">
        <Tabs value={period} onValueChange={(v) => setPeriod(v as BillingPeriod)}>
          <TabsList className="h-12 rounded-full border p-1">
            <TabsTrigger value="monthly" className="rounded-full px-6 py-2">{t("billing.monthly")}</TabsTrigger>
            <TabsTrigger value="annual" className="rounded-full px-6 py-2">{t("billing.annual")}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {isLoading ? <div className="grid gap-6 md:grid-cols-2"><Skeleton className="h-96 rounded-3xl" /><Skeleton className="h-96 rounded-3xl" /></div>
        : error ? <div role="alert" className="rounded-2xl border p-8 text-center space-y-3"><p>{t("publicPricing.error")}</p><Button variant="outline" onClick={() => refetch()}>{t("staffPage.retry")}</Button></div>
        : !visible.length ? <p className="py-12 text-center text-muted-foreground">{t("publicPricing.empty")}</p>
        : <div className={`grid gap-6 mx-auto ${visible.length <= 2 ? "max-w-4xl md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3"}`}>
          {visible.map((p) => {
            const highlighted = highlightedId === p.id;
            const features = publicPlanFeatures(p.features);
            const amount = priceForPeriod(p, period);
            const Icon = p.code === "enterprise" ? Building2 : Waves;
            return <article key={p.id} className={`relative flex flex-col rounded-3xl border p-7 md:p-8 ${highlighted ? "border-primary/50 bg-gradient-to-b from-primary/10 to-card shadow-[var(--shadow-elevated)] ring-1 ring-primary/20" : "bg-card shadow-sm"}`}>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className={`rounded-2xl p-3 ${highlighted ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}><Icon aria-hidden className="h-6 w-6" /></div>
                {highlighted && <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">{t("billing.recommended")}</Badge>}
              </div>
              <h3 className="font-display text-2xl font-semibold">{p.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t(p.code === "enterprise" ? "publicPricing.enterpriseDescription" : "publicPricing.planDescription")}</p>
              <div className="mt-7 flex flex-wrap items-baseline gap-2">
                <bdi className="font-display text-4xl md:text-5xl font-bold tracking-tight">{amount.toLocaleString(lang)}</bdi>
                <span className="text-sm text-muted-foreground">AFN / {t(period === "annual" ? "billing.year" : "billing.month")}</span>
              </div>
              <div className="mt-2 min-h-6 text-xs text-muted-foreground">{period === "annual" && p.annual_free_months > 0
                ? t("billing.saveAmount", { amount: (p.monthly_fee * p.annual_free_months).toLocaleString(lang), currency: "AFN" })
                : t("publicPricing.monthlyNote")}</div>
              <Button asChild variant={highlighted ? "default" : "outline"} className="mt-6 h-11 w-full rounded-xl"><Link to="/signup-pool">{t("publicPricing.choose", { name: p.name })}<ArrowRight aria-hidden className="ms-2 h-4 w-4 rtl:rotate-180" /></Link></Button>
              <div className="mt-7 border-t pt-6">
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/50 p-3 mb-6 text-xs font-medium"><div>{capText(p.staff_cap, "staff")}</div><div>{capText(p.customer_cap, "customers")}</div></div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">{t("publicPricing.included")}</p>
                <ul className="space-y-3 text-sm">{features.map((feature) => <li key={feature.key} className="flex items-start gap-3"><Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{feature.label ?? t(`features.${feature.key}`)}</span></li>)}</ul>
              </div>
            </article>;
          })}
        </div>}
      {visible.length > 0 && <div className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-2"><Wallet aria-hidden className="h-4 w-4 text-primary" />{t("publicPricing.wallet")}</span>
        <span className="flex items-center gap-2"><ShieldCheck aria-hidden className="h-4 w-4 text-primary" />{t("publicPricing.records")}</span>
      </div>}
      {detailed && visible.length > 0 && <div className="mt-20">
        <div className="text-center mb-8"><h2 className="font-display text-3xl font-bold">{t("publicPricing.compare")}</h2><p className="mt-3 text-muted-foreground">{t("publicPricing.compareDescription")}</p></div>
        <div role="region" aria-label={t("publicPricing.compare")} tabIndex={0} className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-muted/50"><tr><th scope="col" className="p-5 text-start font-medium">{t("publicPricing.feature")}</th>{visible.map((p) => <th key={p.id} scope="col" className="p-5 text-center font-semibold">{p.name}</th>)}</tr></thead>
            <tbody>
              {(["staff", "customers"] as const).map((kind) => <tr key={kind} className="border-t"><th scope="row" className="px-5 py-4 text-start font-normal">{t(`plans.${kind}`)}</th>{visible.map((p) => <td key={p.id} className="px-5 py-4 text-center"><bdi>{(kind === "staff" ? p.staff_cap : p.customer_cap)?.toLocaleString(lang) ?? t("publicPricing.unlimited")}</bdi></td>)}</tr>)}
              {compareKeys.map((key) => <tr key={key} className="border-t"><th scope="row" className="px-5 py-4 text-start font-normal">{t(`features.${key}`)}</th>{visible.map((p) => <td key={p.id} className="px-5 py-4 text-center">{p.features?.[key] === true ? <><Check aria-hidden className="mx-auto h-5 w-5 text-primary" /><span className="sr-only">{t("publicPricing.available")}</span></> : <><Minus aria-hidden className="mx-auto h-4 w-4 text-muted-foreground" /><span className="sr-only">{t("publicPricing.unavailable")}</span></>}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      </div>}
    </section>
  );
}
