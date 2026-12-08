import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { toast } from "sonner";
import { Waves, Eye, EyeOff, ArrowLeft, ArrowRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { SEO } from "@/components/SEO";

export default function SignupPool() {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState({
    poolName: "",
    city: "",
    ownerName: "",
    phone: "",
    email: "",
    password: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [showPw, setShowPw] = useState(false);
  const pw = form.password;
  const strength = [pw.length >= 8, pw.length >= 12, /[A-Z]/.test(pw) && /[a-z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(Boolean).length;
  const strengthLabel = strength <= 2 ? "weak" : strength <= 3 ? "fair" : "strong";

  const onGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) toast.error(error.message);
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPhone(form.phone)) { toast.error(t("phoneValidation.invalid")); return; }
    if (step === 1) { setStep(2); return; }
    if (form.password.length < 8) { toast.error(t("signup.pwTooShort")); return; }
    setSubmitting(true);
    try {
      const redirectUrl = `${window.location.origin}/app`;
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: form.ownerName,
            phone: normalizePhone(form.phone),
            locale: i18n.language,
          },
        },
      });
      if (signUpErr) throw signUpErr;
      const userId = signUpData.user?.id;
      if (!userId) throw new Error("Signup failed");

      // Ensure session (if email confirmation is disabled, sign-up returns one).
      if (!signUpData.session) {
        const { error: siErr } = await supabase.auth.signInWithPassword({
          email: form.email,
          password: form.password,
        });
        if (siErr) {
          if (/confirm/i.test(siErr.message)) throw new Error(t("signup.confirmRequired"));
          throw siErr;
        }
      }

      const { data: tenantRow, error: tErr } = await supabase
        .from("tenants")
        .insert({
          name: form.poolName,
          city: form.city,
          phone: normalizePhone(form.phone),
          email: form.email,
          created_by: userId,
          status: "active",
        })
        .select("id")
        .single();
      if (tErr) throw tErr;

      const { error: rErr } = await supabase.from("user_roles").insert({
        user_id: userId,
        tenant_id: tenantRow.id,
        role: "tenant_admin",
      });
      if (rErr) throw rErr;

      toast.success(t("signup.welcome"));
      window.location.assign("/app/onboarding");
    } catch (err: any) {
      toast.error(err?.message ?? t("signup.failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-8">
      <SEO title="Register your pool — AquaPool" description="Create an AquaPool account for your swimming pool: memberships, visits, POS, sessions, and reports." path="/signup-pool" />
      <h1 className="sr-only">{t("auth.registerPool")}</h1>
      <div className="w-full max-w-lg">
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
            <CardTitle>{t("auth.registerPool")}</CardTitle>
            <CardDescription>{t("auth.registerPoolDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-5 space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span className={step === 1 ? "font-medium text-foreground" : ""}>1. {t("signup.stepPool")}</span>
                <span className={step === 2 ? "font-medium text-foreground" : ""}>2. {t("signup.stepAccount")}</span>
              </div>
              <Progress value={step * 50} />
            </div>
            <form onSubmit={onSubmit} className="space-y-4">
              {step === 1 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 md:col-span-2">
                    <Label>{t("auth.poolName")}</Label>
                    <Input required autoFocus value={form.poolName} onChange={set("poolName")} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("auth.city")}</Label>
                    <Input value={form.city} onChange={set("city")} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("common.phone")}</Label>
                    <PhoneInput value={form.phone} onChange={set("phone")} />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <Label>{t("auth.ownerName")}</Label>
                    <Input required autoFocus value={form.ownerName} onChange={set("ownerName")} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("common.email")}</Label>
                    <Input type="email" required value={form.email} onChange={set("email")} />
                    <p className="text-xs text-muted-foreground">{t("signup.emailHint")}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("common.password")}</Label>
                    <div className="relative">
                      <Input type={showPw ? "text" : "password"} required minLength={8} value={form.password} onChange={set("password")} className="pe-10" />
                      <button type="button" onClick={() => setShowPw(!showPw)} aria-label={t("signup.togglePw")}
                        className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-muted-foreground">
                        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {pw && (
                      <div className="space-y-1">
                        <Progress value={(strength / 5) * 100} className="h-1.5" />
                        <p className="text-xs text-muted-foreground">{t(`signup.strength.${strengthLabel}`)}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                {step === 2 && (
                  <Button type="button" variant="outline" onClick={() => setStep(1)} className="gap-2">
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" />{t("onboarding.back")}
                  </Button>
                )}
                <Button type="submit" className="flex-1 gap-2" disabled={submitting}>
                  {step === 1 ? <>{t("onboarding.next")}<ArrowRight className="h-4 w-4 rtl:rotate-180" /></> : t("auth.createPool")}
                </Button>
              </div>
            </form>
            {step === 1 && (
              <>
                <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
                  <div className="h-px flex-1 bg-border" />{t("auth.or")}<div className="h-px flex-1 bg-border" />
                </div>
                <Button type="button" variant="outline" className="w-full" onClick={onGoogle}>
                  {t("auth.continueWithGoogle")}
                </Button>
              </>
            )}
            <p className="mt-4 text-sm text-muted-foreground text-center">
              {t("auth.alreadyAccount")}{" "}
              <Link to="/auth" className="text-primary underline-offset-4 hover:underline">
                {t("auth.signIn")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
