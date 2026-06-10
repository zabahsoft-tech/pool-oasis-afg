import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Waves } from "lucide-react";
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
import { Footer } from "@/components/landing/Footer";

export default function Landing() {
  const { t, i18n } = useTranslation();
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
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/40">
      <SEO title="AquaPool — Swimming Pool Management Software" description="Run your pool with memberships, visits, lockers, POS, sessions, and reports — built for Afghanistan in Dari, Pashto, and English." path="/" />
      {previewMode && (
        <div className="bg-amber-500 text-amber-950 text-center text-sm py-2 font-medium">
          Draft preview — only super admins see this
        </div>
      )}
      <header className="flex items-center justify-between px-6 py-4 max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Waves className="h-5 w-5" />
          </div>
          <span className="font-semibold text-lg">{t("app.name")}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-36"><LanguageSwitcher /></div>
          <Button variant="ghost" asChild>
            <Link to="/auth">{t("landing.signIn")}</Link>
          </Button>
        </div>
      </header>

      <main>
        <Hero data={content.hero} lang={lang} />
        <FeatureGrid data={content.features} lang={lang} />
        <Pricing data={content.pricing} lang={lang} />
        <LogoCloud data={content.logos} lang={lang} />
        <Testimonials data={content.testimonials} lang={lang} />
        <FAQ data={content.faq} lang={lang} />
      </main>
      <Footer data={content.footer} lang={lang} />
    </div>
  );
}
