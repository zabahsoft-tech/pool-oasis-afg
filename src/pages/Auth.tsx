import { useState, useEffect } from "react";
import { appDate } from '@/lib/dates/calendar';
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { toast } from "sonner";
import { Activity, ShieldCheck, Languages } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { SEO } from "@/components/SEO";
import { supabase } from "@/integrations/supabase/client";

export default function Auth() {
  const { t } = useTranslation();
  const { signIn, session, loading, roles, tenant, accountActive } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() => {
    try { return localStorage.getItem("aquapool_remember_me") !== "false"; } catch { return true; }
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && session && accountActive) {
      const customerOnly = roles.length > 0 && roles.every((r) => r === "customer");
      if (customerOnly) navigate("/me", { replace: true });
      else if (roles.includes("super_admin") && !tenant) navigate("/admin", { replace: true });
      else if (tenant && tenant.status !== "active") navigate("/pending", { replace: true });
      else navigate("/app", { replace: true });
    }
  }, [loading, session, roles, tenant, accountActive, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signIn(email, password, rememberMe);
    setSubmitting(false);
    if (error) toast.error(error === "account_inactive" ? t("auth.accountInactive") : error);
  };

  const onGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) toast.error(error.message);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      <SEO title="Sign in — AquaPool" description="Sign in to your AquaPool account to manage your pool, memberships, visits, and point-of-sale." path="/auth" />
      <h1 className="sr-only">{t("auth.signInTitle")}</h1>
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground">
        <div aria-hidden className="pointer-events-none absolute -top-24 -end-24 h-96 w-96 rounded-full bg-primary-foreground/10 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute bottom-24 -start-20 h-72 w-72 rounded-full bg-primary-foreground/10 blur-3xl" />
        <svg aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 w-full text-primary-foreground/10" viewBox="0 0 1440 320" preserveAspectRatio="none" height="220">
          <path fill="currentColor" d="M0,224L60,208C120,192,240,160,360,165.3C480,171,600,213,720,218.7C840,224,960,192,1080,170.7C1200,149,1320,139,1380,133.3L1440,128L1440,320L0,320Z" />
          <path fill="currentColor" d="M0,288L80,272C160,256,320,224,480,229.3C640,235,800,277,960,282.7C1120,288,1280,256,1360,240L1440,224L1440,320L0,320Z" />
        </svg>
        <Link to="/" className="relative flex items-center gap-3">
          <BrandLogo size={40} className="ring-2 ring-primary-foreground/30" />
          <span className="text-lg font-semibold">{t("app.name")}</span>
        </Link>
        <div className="relative max-w-md space-y-6">
          <h2 className="text-4xl font-bold leading-tight">{t("auth.heroTitle")}</h2>
          <p className="text-primary-foreground/80 text-lg">{t("auth.heroDesc")}</p>
          <ul className="space-y-3">
            {[{ i: Activity, k: "auth.feat1" }, { i: ShieldCheck, k: "auth.feat2" }, { i: Languages, k: "auth.feat3" }].map(({ i: Icon, k }) => (
              <li key={k} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-foreground/15 backdrop-blur"><Icon className="h-4 w-4" /></span>
                <span className="font-medium">{t(k)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-primary-foreground/60">© {appDate(new Date(), undefined, { year: 'numeric' })} {t("app.name")}</p>
      </aside>
      <main className="relative flex items-center justify-center px-4 py-10 bg-muted/30">
      <div className="w-full max-w-md">
        <div className="flex justify-between items-center mb-8">
          <Link to="/" className="flex items-center gap-2 lg:invisible">
            <BrandLogo size={36} />
            <span className="font-semibold">{t("app.name")}</span>
          </Link>
          <div className="w-32"><LanguageSwitcher /></div>
        </div>
        <Card className="border-border/60 shadow-xl backdrop-blur">
          <CardHeader>
            <CardTitle className="text-2xl">{t("auth.signInTitle")}</CardTitle>
            <CardDescription>{t("auth.signInDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              onClick={onGoogle}
              className="w-full gap-[10px] px-3 border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F] text-sm font-medium"
              style={{ fontFamily: "'Google Sans', var(--font-sans, sans-serif)" }}
            >
              <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
              {t("auth.continueWithGoogle")}
            </Button>
            <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
              <div className="h-px flex-1 bg-border" />{t("auth.or")}<div className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t("common.email")}</Label>
                <Input className="h-11" id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">{t("common.password")}</Label>
                  <Link to="/forgot-password" className="text-xs text-primary underline-offset-4 hover:underline">
                    {t("auth.forgotPassword")}
                  </Link>
                </div>
                <Input className="h-11" id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="rememberMe"
                  checked={rememberMe}
                  onCheckedChange={(v) => setRememberMe(v === true)}
                />
                <Label htmlFor="rememberMe" className="cursor-pointer text-sm font-normal">
                  {t("auth.rememberMe")}
                </Label>
              </div>
              <Button type="submit" className="w-full h-11 text-base" disabled={submitting}>
                {t("auth.signInWithEmail")}
              </Button>
            </form>
            <p className="mt-4 text-sm text-muted-foreground text-center">
              {t("auth.noAccount")}{" "}
              <Link to="/signup-pool" className="text-primary underline-offset-4 hover:underline">
                {t("auth.registerPool")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
      </main>
    </div>
  );
}
