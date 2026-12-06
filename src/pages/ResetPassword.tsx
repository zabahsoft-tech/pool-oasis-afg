import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { toast } from "sonner";
import { Waves, ArrowLeft } from "lucide-react";
import { SEO } from "@/components/SEO";

export default function ResetPassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [valid, setValid] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    const type = new URLSearchParams(hash.replace("#", "?")).get("type");
    if (type === "recovery") {
      setValid(true);
    } else {
      toast.error(t("auth.invalidResetLink"));
    }
  }, [t]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error(t("auth.passwordsDoNotMatch"));
      return;
    }
    if (password.length < 6) {
      toast.error(t("auth.passwordTooShort"));
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
    } else {
      setDone(true);
      toast.success(t("auth.passwordResetSuccess"));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
      <SEO title={t("auth.resetPasswordTitle")} description={t("auth.resetPasswordDesc")} path="/reset-password" />
      <h1 className="sr-only">{t("auth.resetPasswordTitle")}</h1>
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
            <CardTitle>{t("auth.resetPasswordTitle")}</CardTitle>
            <CardDescription>{t("auth.resetPasswordDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <div className="space-y-4 text-center">
                <p className="text-muted-foreground">{t("auth.passwordResetSuccess")}</p>
                <Button className="w-full" onClick={() => navigate("/auth", { replace: true })}>
                  {t("auth.signIn")}
                </Button>
              </div>
            ) : !valid ? (
              <div className="space-y-4 text-center">
                <p className="text-muted-foreground">{t("auth.invalidResetLink")}</p>
                <Button variant="outline" className="w-full" onClick={() => navigate("/forgot-password")}>
                  {t("auth.requestNewLink")}
                </Button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">{t("auth.newPassword")}</Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">{t("auth.confirmNewPassword")}</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {t("auth.updatePassword")}
                </Button>
              </form>
            )}
            <p className="mt-4 text-sm text-muted-foreground text-center">
              <Link to="/auth" className="text-primary underline-offset-4 hover:underline inline-flex items-center">
                <ArrowLeft className="me-1 h-3 w-3 rtl:rotate-180" />
                {t("auth.backToSignIn")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
