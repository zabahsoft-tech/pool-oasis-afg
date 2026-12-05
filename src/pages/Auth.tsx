import { useState, useEffect } from "react";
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
import { Waves } from "lucide-react";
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
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
      <SEO title="Sign in — AquaPool" description="Sign in to your AquaPool account to manage your pool, memberships, visits, and point-of-sale." path="/auth" />
      <h1 className="sr-only">{t("auth.signInTitle")}</h1>
      <div className="w-full max-w-md">
        <div className="flex justify-between items-center mb-6">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Waves className="h-5 w-5" />
            </div>
            <span className="font-semibold">{t("app.name")}</span>
          </Link>
          <div className="w-32"><LanguageSwitcher /></div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>{t("auth.signInTitle")}</CardTitle>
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
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">{t("common.password")}</Label>
                  <Link to="/forgot-password" className="text-xs text-primary underline-offset-4 hover:underline">
                    {t("auth.forgotPassword")}
                  </Link>
                </div>
                <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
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
              <Button type="submit" className="w-full" disabled={submitting}>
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
    </div>
  );
}
