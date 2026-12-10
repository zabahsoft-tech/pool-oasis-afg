import { useTranslation } from "react-i18next";
import { DoorOpen, BadgeCheck, KeyRound, ShoppingCart, Wallet, Handshake, Users, BarChart3, Globe } from "lucide-react";
import { SEO } from "@/components/SEO";
import { MarketingLayout, PageHero } from "@/components/marketing/MarketingLayout";
import { Reveal } from "@/components/marketing/Reveal";
import { CtaBand, DashboardMock } from "@/components/marketing/Sections";
import { useLandingContent } from "@/components/marketing/useLandingContent";

const GROUPS = [
  ["g1", [["entry", DoorOpen], ["members", BadgeCheck], ["lockers", KeyRound]]],
  ["g2", [["pos", ShoppingCart], ["shifts", Wallet], ["partners", Handshake]]],
  ["g3", [["hr", Users], ["reports", BarChart3], ["website", Globe]]],
] as const;

export default function FeaturesPage() {
  const { t } = useTranslation();
  const content = useLandingContent();
  return (
    <MarketingLayout content={content}>
      <SEO title="Features — AquaPool pool management" description="Entrance keys, memberships, lockers, POS, shift reconciliation, partners, payroll and reports for swimming pools." path="/features" />
      <PageHero eyebrow={t("marketing.nav.features")} title={t("marketing.features.title")} subtitle={t("marketing.features.subtitle")} />
      {GROUPS.map(([g, items], gi) => (
        <section key={g} className="max-w-6xl mx-auto px-6 py-12">
          <div className={`grid gap-10 items-center lg:grid-cols-2 ${gi % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
            <div>
              <Reveal><h2 className="font-display text-2xl md:text-3xl font-bold">{t(`marketing.features.${g}`)}</h2></Reveal>
              <div className="mt-6 space-y-4">
                {items.map(([k, Icon], i) => {
                  const [title, desc] = t(`marketing.features.f.${k}`, { returnObjects: true }) as string[];
                  return (
                    <Reveal key={k} delay={i * 100}>
                      <div className="group flex gap-4 rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-elevated)] hover:border-primary/30">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="h-5 w-5" /></div>
                        <div><div className="font-semibold">{title}</div><p className="mt-1 text-sm text-muted-foreground">{desc}</p></div>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </div>
            <Reveal delay={150} className="hidden lg:block"><DashboardMock /></Reveal>
          </div>
        </section>
      ))}
      <CtaBand />
    </MarketingLayout>
  );
}
