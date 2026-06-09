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

export default function Settings() {
  const { t } = useTranslation();
  const { tenant, refresh } = useAuth();
  const [form, setForm] = useState({ name: "", city: "", phone: "", email: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!tenant) return;
    supabase.from("tenants").select("name, city, phone, email").eq("id", tenant.id).maybeSingle()
      .then(({ data }) => { if (data) setForm({ name: data.name ?? "", city: data.city ?? "", phone: data.phone ?? "", email: data.email ?? "" }); });
  }, [tenant]);

  const save = async () => {
    if (!tenant) return;
    setSaving(true);
    const { error } = await supabase.from("tenants").update(form).eq("id", tenant.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success("Saved"); refresh(); }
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
        <CardHeader><CardTitle className="text-base">{t("settings.language")}</CardTitle></CardHeader>
        <CardContent><LanguageSwitcher /></CardContent>
      </Card>
    </div>
  );
}
