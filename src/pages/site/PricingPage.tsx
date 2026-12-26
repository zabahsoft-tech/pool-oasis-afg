import { useTranslation } from "react-i18next";
import { SEO } from "@/components/SEO";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { MarketingLayout, PageHero } from "@/components/marketing/MarketingLayout";
import { Reveal } from "@/components/marketing/Reveal";
import { CtaBand } from "@/components/marketing/Sections";
import { Pricing } from "@/components/landing/Pricing";
import { useLandingContent } from "@/components/marketing/useLandingContent";

export default function PricingPage() {
  const { t, i18n } = useTranslation();
  const content = useLandingContent();
  return (
    <MarketingLayout content={content}>
      <SEO title="Pricing — ZPool" description="Simple wallet-funded plans for swimming pools. Upgrade any time and keep your records." path="/pricing" />
      <PageHero eyebrow={t("marketing.nav.pricing")} title={t("marketing.pricing.title")} subtitle={t("marketing.pricing.subtitle")} />
      <Reveal><Pricing data={{ ...content.pricing, enabled: true }} lang={i18n.language || "en"} detailed /></Reveal>
      <section className="max-w-3xl mx-auto px-6 py-12">
        <Accordion type="single" collapsible>
          {[1, 2, 3].map((n, i) => (
            <Reveal key={n} delay={i * 80}>
              <AccordionItem value={`q${n}`}>
                <AccordionTrigger className="text-start">{t(`marketing.pricing.q${n}`)}</AccordionTrigger>
                <AccordionContent>{t(`marketing.pricing.a${n}`)}</AccordionContent>
              </AccordionItem>
            </Reveal>
          ))}
        </Accordion>
      </section>
      <CtaBand />
    </MarketingLayout>
  );
}
