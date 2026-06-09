import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { toast } from "sonner";
import { Copy, BellRing } from "lucide-react";
import { EntryFeesCard } from "@/components/admin/EntryFeesCard";

export default function Settings() {
  const { t } = useTranslation();
  const { tenant, refresh } = useAuth();
  const [form, setForm] = useState({ name: "", city: "", phone: "", email: "" });
  const [slug, setSlug] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!tenant) return;
    supabase.from("tenants").select("name, city, phone, email, slug").eq("id", tenant.id).maybeSingle()
      .then(({ data }) => {
        if (data) {
          setForm({ name: data.name ?? "", city: data.city ?? "", phone: data.phone ?? "", email: data.email ?? "" });
          setSlug((data as any).slug ?? "");
        }
      });
  }, [tenant]);

  const save = async () => {
    if (!tenant) return;
    setSaving(true);
    const { error } = await supabase.from("tenants").update(form).eq("id", tenant.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success("Saved"); refresh(); }
  };

  const signupLink = slug ? `${window.location.origin}/customer-signup?tenant=${slug}` : "";

  const copy = () => {
    navigator.clipboard.writeText(signupLink);
    toast.success(t("settings.copied"));
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold">{t("settings.title")}</h1>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.poolProfile")}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1"><Label>{t("auth.poolName")}</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="space-y-1"><Label>{t("auth.city")}</Label>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          <div className="space-y-1"><Label>{t("common.phone")}</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="space-y-1"><Label>{t("common.email")}</Label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <Button onClick={save} disabled={saving}>{t("common.save")}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.customerSignup")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">{t("settings.customerSignupHint")}</p>
          <div className="flex gap-2">
            <Input readOnly value={signupLink} />
            <Button variant="outline" onClick={copy} disabled={!signupLink}>
              <Copy className="h-4 w-4 me-2" />{t("settings.copy")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {tenant && <EntryFeesCard tenantId={tenant.id} />}

      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.reminders")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">{t("settings.remindersHint")}</p>
          <Button variant="outline" onClick={async () => {
            const { data, error } = await (supabase.rpc as any)("scan_expiring_memberships");
            if (error) toast.error(error.message);
            else toast.success(`${t("settings.remindersDone")} (${data ?? 0})`);
          }}>
            <BellRing className="h-4 w-4 me-2" />{t("settings.runReminders")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.language")}</CardTitle></CardHeader>
        <CardContent><LanguageSwitcher /></CardContent>
      </Card>
    </div>
  );
}
