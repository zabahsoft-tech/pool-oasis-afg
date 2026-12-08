import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { toast } from "sonner";
import { Waves } from "lucide-react";
import { SEO } from "@/components/SEO";

export default function CustomerSignup() {
  const { t } = useTranslation();
  const [sp] = useSearchParams();
  const slug = sp.get("tenant") ?? "";
  const navigate = useNavigate();
  const [tenantName, setTenantName] = useState<string | null>(null);
  const [form, setForm] = useState({ email: "", password: "", fullName: "", phone: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!slug) return;
    (supabase.rpc as any)("get_public_tenant", { _slug: slug })
      .then(({ data }: { data: Array<{ name: string }> | null }) =>
        setTenantName(data?.[0]?.name ?? null),
      );
  }, [slug]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPhone(form.phone)) { toast.error(t("phoneValidation.invalid")); return; }
    if (!slug) { toast.error(t("feedback.toast.missingTenant")); return; }
    setBusy(true);
    try {
      const { error: signErr } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/me`,
          data: { full_name: form.fullName, phone: normalizePhone(form.phone) },
        },
      });
      if (signErr) throw signErr;
      const { error: rpcErr } = await (supabase.rpc as any)("customer_signup", {
        _tenant_slug: slug,
        _full_name: form.fullName,
        _phone: normalizePhone(form.phone),
      });
      if (rpcErr) throw rpcErr;
      toast.success(t("portal.signupSuccess"));
      navigate("/me", { replace: true });
    } catch (e: any) {
      toast.error(e.message ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
      <SEO title="Customer sign up — AquaPool" description="Create a customer account at your pool to book sessions, view memberships, and track visits." path="/customer-signup" />
      <h1 className="sr-only">{t("portal.signupTitle")}</h1>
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
            <CardTitle>{t("portal.signupTitle")}</CardTitle>
            <CardDescription>
              {tenantName ? `${t("portal.signupDesc")} ${tenantName}` : t("portal.signupDesc")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!slug ? (
              <p className="text-sm text-destructive">{t("portal.noSlug")}</p>
            ) : (
              <form onSubmit={onSubmit} className="space-y-3">
                <div className="space-y-1"><Label>{t("customers.fullName")}</Label>
                  <Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
                <div className="space-y-1"><Label>{t("common.phone")}</Label>
                  <PhoneInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div className="space-y-1"><Label>{t("common.email")}</Label>
                  <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                <div className="space-y-1"><Label>{t("common.password")}</Label>
                  <Input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
                <Button type="submit" className="w-full" disabled={busy}>{t("auth.signUp")}</Button>
              </form>
            )}
            <p className="mt-4 text-sm text-muted-foreground text-center">
              {t("auth.alreadyAccount")}{" "}
              <Link to="/auth" className="text-primary underline-offset-4 hover:underline">{t("auth.signIn")}</Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
