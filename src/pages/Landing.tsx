import { useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SEO } from "@/components/SEO";
import { useAuth } from "@/lib/auth/AuthContext";
import { fetchPublishedLanding, fetchDraftLanding } from "@/lib/landing/api";
import type { LandingContent } from "@/lib/landing/types";
import { DEFAULT_LANDING } from "@/lib/landing/defaults";
import { Hero } from "@/components/landing/Hero";
import { FeatureGrid } from "@/components/landing/FeatureGrid";
import { Pricing } from "@/components/landing/Pricing";
import { Testimonials } from "@/components/landing/Testimonials";
import { LogoCloud } from "@/components/landing/LogoCloud";
import { FAQ } from "@/components/landing/FAQ";
import { TelegramChannel } from "@/components/landing/TelegramChannel";
import { MarketingLayout } from "@/components/marketing/MarketingLayout";
import { Reveal } from "@/components/marketing/Reveal";
import { StatsBand, HowItWorks, CtaBand } from "@/components/marketing/Sections";

export default function Landing() {
  const { i18n } = useTranslation();
  const { session, loading, roles, tenant } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const previewMode = params.get("preview") === "draft" && roles.includes("super_admin");
  const [content, setContent] = useState<LandingContent>(DEFAULT_LANDING);

  useEffect(() => {
    (previewMode ? fetchDraftLanding() : fetchPublishedLanding())
      .then(setContent)
      .catch(() => setContent(DEFAULT_LANDING));
  }, [previewMode]);

  useEffect(() => {
    if (previewMode) return;
    if (loading || !session) return;
    const customerOnly = roles.length > 0 && roles.every((r) => r === "customer");
    if (customerOnly) navigate("/me", { replace: true });
    else if (roles.includes("super_admin") && !tenant) navigate("/admin", { replace: true });
    else if (tenant && tenant.status !== "active") navigate("/pending", { replace: true });
    else navigate("/app", { replace: true });
  }, [loading, session, roles, tenant, navigate, previewMode]);

  const lang = i18n.language || "en";

  return (
    <MarketingLayout content={content} banner={previewMode ? (
      <div className="bg-amber-500 text-amber-950 text-center text-sm py-2 font-medium">Draft preview — only super admins see this</div>
    ) : undefined}>
      <SEO title="ZPool — Swimming Pool Management Software" description="Run your pool with memberships, visits, lockers, POS, sessions, and reports — built for Afghanistan in Dari, Pashto, and English." path="/" />
      <Hero data={content.hero} lang={lang} />
      <StatsBand />
      <Reveal><FeatureGrid data={content.features} lang={lang} /></Reveal>
      <HowItWorks />
      <Reveal><TelegramChannel data={content.telegram} lang={lang} /></Reveal>
      <Reveal><Pricing data={content.pricing} lang={lang} /></Reveal>
      <Reveal><LogoCloud data={content.logos} lang={lang} /></Reveal>
      <Reveal><Testimonials data={content.testimonials} lang={lang} /></Reveal>
      <Reveal><FAQ data={content.faq} lang={lang} /></Reveal>
      <CtaBand />
    </MarketingLayout>
  );
}
