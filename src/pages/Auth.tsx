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

export default function Auth() {
  const { t } = useTranslation();
  const { signIn, session, loading, roles, tenant } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() => {
    try { return localStorage.getItem("aquapool_remember_me") !== "false"; } catch { return true; }
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && session) {
      const customerOnly = roles.length > 0 && roles.every((r) => r === "customer");
      if (customerOnly) navigate("/me", { replace: true });
      else if (roles.includes("super_admin") && !tenant) navigate("/admin", { replace: true });
      else if (tenant && tenant.status !== "active") navigate("/pending", { replace: true });
      else navigate("/app", { replace: true });
    }
  }, [loading, session, roles, tenant, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signIn(email, password, rememberMe);
    setSubmitting(false);
    if (error) toast.error(error);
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
