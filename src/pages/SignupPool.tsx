import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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

export default function SignupPool() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    poolName: "",
    city: "",
    ownerName: "",
    phone: "",
    email: "",
    password: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
            phone: form.phone,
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
        if (siErr) throw siErr;
      }

      const { data: tenantRow, error: tErr } = await supabase
        .from("tenants")
        .insert({
          name: form.poolName,
          city: form.city,
          phone: form.phone,
          email: form.email,
          created_by: userId,
          status: "pending",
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

      toast.success("Pool registered. Awaiting approval.");
      navigate("/pending", { replace: true });
    } catch (err: any) {
      toast.error(err?.message ?? "Could not register pool");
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
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("auth.poolName")}</Label>
                  <Input required value={form.poolName} onChange={set("poolName")} />
                </div>
                <div className="space-y-2">
                  <Label>{t("auth.city")}</Label>
                  <Input value={form.city} onChange={set("city")} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>{t("auth.ownerName")}</Label>
                  <Input required value={form.ownerName} onChange={set("ownerName")} />
                </div>
                <div className="space-y-2">
                  <Label>{t("common.phone")}</Label>
                  <Input value={form.phone} onChange={set("phone")} />
                </div>
                <div className="space-y-2">
                  <Label>{t("common.email")}</Label>
                  <Input type="email" required value={form.email} onChange={set("email")} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>{t("common.password")}</Label>
                  <Input type="password" required minLength={6} value={form.password} onChange={set("password")} />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {t("auth.createPool")}
              </Button>
            </form>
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
