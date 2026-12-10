import { useTranslation } from "react-i18next";
import { Languages, ShieldCheck, Sparkles } from "lucide-react";
import { SEO } from "@/components/SEO";
import { MarketingLayout, PageHero } from "@/components/marketing/MarketingLayout";
import { Reveal } from "@/components/marketing/Reveal";
import { CtaBand, StatsBand } from "@/components/marketing/Sections";
import { useLandingContent } from "@/components/marketing/useLandingContent";

export default function AboutPage() {
  const { t } = useTranslation();
  const content = useLandingContent();
  const values = [[Languages, "v1"], [ShieldCheck, "v2"], [Sparkles, "v3"]] as const;
  return (
    <MarketingLayout content={content}>
      <SEO title="About — AquaPool" description="Pool management software made for Afghanistan, in Dari, Pashto and English." path="/about" />
      <PageHero eyebrow={t("marketing.about.eyebrow")} title={t("marketing.about.title")} />
      <Reveal className="max-w-3xl mx-auto px-6 text-lg md:text-xl leading-relaxed text-muted-foreground text-center">
        <p>{t("marketing.about.body")}</p>
      </Reveal>
      <StatsBand />
      <section className="max-w-6xl mx-auto px-6 py-12 grid gap-6 md:grid-cols-3">
        {values.map(([Icon, k], i) => (
          <Reveal key={k} delay={i * 120}>
            <div className="h-full rounded-3xl border bg-card p-8 transition-all hover:-translate-y-1 hover:shadow-[var(--shadow-elevated)]">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-primary-foreground" style={{ background: "var(--gradient-primary)" }}><Icon className="h-6 w-6" /></div>
              <h3 className="mt-5 font-display text-xl font-semibold">{t(`marketing.about.${k}t`)}</h3>
              <p className="mt-2 text-muted-foreground">{t(`marketing.about.${k}d`)}</p>
            </div>
          </Reveal>
        ))}
      </section>
      <CtaBand />
    </MarketingLayout>
  );
}
