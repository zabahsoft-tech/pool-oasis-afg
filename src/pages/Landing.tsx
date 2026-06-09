import { Link, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Waves, Users, KeyRound, BarChart3, ShieldCheck } from "lucide-react";
import { SEO } from "@/components/SEO";
import { useAuth } from "@/lib/auth/AuthContext";

export default function Landing() {
  const { t } = useTranslation();
  const { session, loading, roles, tenant } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !session) return;
    const customerOnly = roles.length > 0 && roles.every((r) => r === "customer");
    if (customerOnly) navigate("/me", { replace: true });
    else if (roles.includes("super_admin") && !tenant) navigate("/admin", { replace: true });
    else if (tenant && tenant.status !== "active") navigate("/pending", { replace: true });
    else navigate("/app", { replace: true });
  }, [loading, session, roles, tenant, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/40">
      <SEO title="AquaPool — Swimming Pool Management Software" description="Run your pool with memberships, visits, lockers, POS, sessions, and reports — built for Afghanistan in Dari, Pashto, and English." path="/" />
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

      <main className="max-w-6xl mx-auto px-6 py-16 md:py-24">
        <div className="text-center max-w-3xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground">
            {t("landing.heroTitle")}
          </h1>
          <p className="mt-6 text-lg text-muted-foreground leading-relaxed">
            {t("landing.heroSub")}
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild>
              <Link to="/signup-pool">{t("landing.cta")}</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/auth">{t("landing.signIn")}</Link>
            </Button>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Users, title: t("customers.title") },
            { icon: KeyRound, title: t("keys.title") },
            { icon: BarChart3, title: t("dashboard.title") },
            { icon: ShieldCheck, title: t("settings.title") },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border bg-card p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <div className="mt-4 font-semibold">{f.title}</div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
