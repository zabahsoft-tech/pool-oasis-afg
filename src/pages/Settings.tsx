import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhoneFields, isValidPhone } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { CalendarPreferences } from "@/components/CalendarPreferences";
import { TenantLogo } from "@/components/TenantLogo";
import { TENANT_LOGO_BUCKET, logoStoragePath } from "@/lib/tenantLogo";
import { toast } from "sonner";
import { Copy, BellRing, Upload, Trash2, Palette, Phone, Receipt, Users, Settings2, LayoutGrid, FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useSearchParams } from "react-router-dom";
import { EntryFeesCard } from "@/components/admin/EntryFeesCard";
import { MemberCodeCard } from "@/components/customers/MemberCodeCard";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { useAuth as useAuthHook } from "@/lib/auth/AuthContext";

interface TenantForm {
  name: string;
  slug: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  tax_id: string;
  logo_url: string;
  brand_color: string;
  receipt_header: string;
  receipt_footer: string;
  receipt_format: "thermal" | "a4";
}

const EMPTY: TenantForm = {
  name: "", slug: "", city: "", address: "", phone: "", email: "",
  website: "", tax_id: "", logo_url: "", brand_color: "",
  receipt_header: "", receipt_footer: "", receipt_format: "thermal",
};

export default function Settings() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const TABS = ["branding", "contact", "receipts", "customers", "general", "more"];
  const tab = TABS.includes(params.get("tab") ?? "") ? params.get("tab")! : "branding";
  const setTab = (v: string) => setParams((p) => { p.set("tab", v); return p; }, { replace: true });
  const { tenant, refresh } = useAuth();
  const [form, setForm] = useState<TenantForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!tenant) return;
    supabase.from("tenants")
      .select("name, slug, city, address, phone, email, website, tax_id, logo_url, brand_color, receipt_header, receipt_footer, receipt_format")
      .eq("id", tenant.id).maybeSingle()
      .then(({ data }) => {
        if (data) {
          setForm({
            name: data.name ?? "",
            slug: (data as any).slug ?? "",
            city: data.city ?? "",
            address: (data as any).address ?? "",
            phone: data.phone ?? "",
            email: data.email ?? "",
            website: (data as any).website ?? "",
            tax_id: (data as any).tax_id ?? "",
            logo_url: (data as any).logo_url ?? "",
            brand_color: (data as any).brand_color ?? "",
            receipt_header: (data as any).receipt_header ?? "",
            receipt_footer: (data as any).receipt_footer ?? "",
            receipt_format: ((data as any).receipt_format === "a4" ? "a4" : "thermal"),
          });
        }
      });
  }, [tenant]);

  const set = (k: keyof TenantForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!tenant) return;
    if (!isValidPhone(form.phone)) return toast.error(t("phoneValidation.invalid"));
    setSaving(true);
    const payload: any = { ...normalizePhoneFields(form), slug: form.slug || null };
    const { error } = await supabase.from("tenants").update(payload).eq("id", tenant.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success(t("common.saved") || "Saved"); refresh(); }
  };

  const handleLogoUpload = async (file: File) => {
    if (!tenant) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t("settings.logoTooLarge") || "Logo must be under 2MB");
      return;
    }
    setUploading(true);
    const path = logoStoragePath(tenant.id, file);
    const { error } = await supabase.storage.from(TENANT_LOGO_BUCKET)
      .upload(path, file, { upsert: true, contentType: file.type });
    if (error) {
      setUploading(false);
      toast.error(error.message);
      return;
    }
    // Best-effort: delete old logo
    if (form.logo_url && form.logo_url !== path && form.logo_url.startsWith(`${tenant.id}/`)) {
      await supabase.storage.from(TENANT_LOGO_BUCKET).remove([form.logo_url]);
    }
    const { error: upErr } = await supabase.from("tenants").update({ logo_url: path }).eq("id", tenant.id);
    setUploading(false);
    if (upErr) { toast.error(upErr.message); return; }
    set("logo_url", path);
    toast.success(t("settings.logoUploaded") || "Logo updated");
    refresh();
  };

  const removeLogo = async () => {
    if (!tenant || !form.logo_url) return;
    if (form.logo_url.startsWith(`${tenant.id}/`)) {
      await supabase.storage.from(TENANT_LOGO_BUCKET).remove([form.logo_url]);
    }
    await supabase.from("tenants").update({ logo_url: null }).eq("id", tenant.id);
    set("logo_url", "");
    toast.success(t("settings.logoRemoved") || "Logo removed");
    refresh();
  };

  const signupLink = form.slug ? `${window.location.origin}/customer-signup?tenant=${form.slug}` : "";

  const copy = () => {
    navigator.clipboard.writeText(signupLink);
    toast.success(t("settings.copied"));
  };

  const saveBar = (
    <Button onClick={save} disabled={saving}>{saving ? "…" : t("common.save")}</Button>
  );
  const formTab = ["branding", "contact", "receipts"].includes(tab);

  return (
    <div className="space-y-4 w-full">
      <div className="sticky top-0 z-10 -mx-2 px-2 py-2 bg-background/80 backdrop-blur flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("settings.title")}</h1>
        {formTab && saveBar}
      </div>

      <Tabs value={tab} onValueChange={setTab} dir={i18n.dir()}>
        <div className="overflow-x-auto -mx-1 px-1">
          <TabsList className="w-max">
            <TabsTrigger value="branding" className="gap-1.5 shrink-0"><Palette className="h-4 w-4" />{t("settings.tabs.branding")}</TabsTrigger>
            <TabsTrigger value="contact" className="gap-1.5 shrink-0"><Phone className="h-4 w-4" />{t("settings.tabs.contact")}</TabsTrigger>
            <TabsTrigger value="receipts" className="gap-1.5 shrink-0"><Receipt className="h-4 w-4" />{t("settings.tabs.receipts")}</TabsTrigger>
            <TabsTrigger value="customers" className="gap-1.5 shrink-0"><Users className="h-4 w-4" />{t("settings.tabs.customers")}</TabsTrigger>
            <TabsTrigger value="general" className="gap-1.5 shrink-0"><Settings2 className="h-4 w-4" />{t("settings.tabs.general")}</TabsTrigger>
            <TabsTrigger value="more" className="gap-1.5 shrink-0"><LayoutGrid className="h-4 w-4" />{t("settings.tabs.more")}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="branding" className="space-y-6 mt-4">
      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.branding") || "Branding & receipt"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <TenantLogo logoUrl={form.logo_url} name={form.name} size={72} />
            <div className="flex flex-col gap-2">
              <label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f); e.target.value = ""; }}
                />
                <Button asChild variant="outline" size="sm" disabled={uploading}>
                  <span><Upload className="h-4 w-4 me-2" />{uploading ? "…" : (t("settings.uploadLogo") || "Upload logo")}</span>
                </Button>
              </label>
              {form.logo_url && (
                <Button variant="ghost" size="sm" onClick={removeLogo}>
                  <Trash2 className="h-4 w-4 me-2" />{t("common.remove") || "Remove"}
                </Button>
              )}
              <p className="text-xs text-muted-foreground">PNG/JPG/SVG · ≤ 2MB</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1 col-span-2"><Label>{t("auth.poolName")}</Label>
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div className="space-y-1"><Label>Slug</Label>
              <Input value={form.slug} placeholder="my-pool" onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} /></div>
            <div className="space-y-1"><Label>{t("settings.brandColor") || "Brand color"}</Label>
              <div className="flex gap-2">
                <Input type="color" value={form.brand_color || "#0f172a"} onChange={(e) => set("brand_color", e.target.value)} className="w-14 p-1" />
                <Input value={form.brand_color} placeholder="#0f172a" onChange={(e) => set("brand_color", e.target.value)} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
        </TabsContent>
        <TabsContent value="contact" className="space-y-6 mt-4">
      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.contact") || "Contact information"}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          <div className="space-y-1"><Label>{t("auth.city")}</Label>
            <Input value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
          <div className="space-y-1"><Label>{t("common.phone")}</Label>
            <PhoneInput value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="space-y-1 col-span-2"><Label>{t("settings.address") || "Address"}</Label>
            <Input value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div className="space-y-1"><Label>{t("common.email")}</Label>
            <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></div>
          <div className="space-y-1"><Label>{t("settings.website") || "Website"}</Label>
            <Input value={form.website} placeholder="https://" onChange={(e) => set("website", e.target.value)} /></div>
          <div className="space-y-1 col-span-2"><Label>{t("settings.taxId") || "Tax ID"}</Label>
            <Input value={form.tax_id} onChange={(e) => set("tax_id", e.target.value)} /></div>
        </CardContent>
      </Card>
        </TabsContent>
        <TabsContent value="receipts" className="space-y-6 mt-4">
      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.receipt") || "Receipt text & format"}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>{t("settings.receiptFormat") || "Default receipt format"}</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["thermal", "a4"] as const).map((fmt) => (
                <Button
                  key={fmt}
                  type="button"
                  variant={form.receipt_format === fmt ? "default" : "outline"}
                  onClick={() => set("receipt_format", fmt)}
                >
                  {fmt === "thermal" ? (t("settings.thermal") || "Thermal (80mm)") : (t("settings.a4") || "A4 page")}
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-1"><Label>{t("settings.receiptHeader") || "Header note (above items)"}</Label>
            <Textarea rows={2} value={form.receipt_header} onChange={(e) => set("receipt_header", e.target.value)} /></div>
          <div className="space-y-1"><Label>{t("settings.receiptFooter") || "Footer note (below total)"}</Label>
            <Textarea rows={2} value={form.receipt_footer} placeholder="Thank you!" onChange={(e) => set("receipt_footer", e.target.value)} /></div>
        </CardContent>
      </Card>
        </TabsContent>
        <TabsContent value="customers" className="space-y-6 mt-4">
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
      {tenant && <MemberCodeCard tenantId={tenant.id} />}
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
        </TabsContent>
        <TabsContent value="general" className="space-y-6 mt-4">
      <Card>
        <CardHeader><CardTitle className="text-base">{t("settings.language")}</CardTitle></CardHeader>
        <CardContent><LanguageSwitcher /></CardContent>
      </Card>
      <CalendarPreferences />
      <MyProfileCard />
        </TabsContent>
        <TabsContent value="more" className="space-y-6 mt-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <Link to="/app/settings/notifications">
          <Card className="h-full hover:border-primary transition-colors">
            <CardContent className="p-5 flex gap-3 items-start">
              <BellRing className="h-5 w-5 text-primary shrink-0" />
              <div><div className="font-medium">{t("settings.tabs.notifications")}</div>
              <p className="text-sm text-muted-foreground">{t("settings.tabs.notificationsHint")}</p></div>
            </CardContent>
          </Card>
        </Link>
        <Link to="/app/settings/documents">
          <Card className="h-full hover:border-primary transition-colors">
            <CardContent className="p-5 flex gap-3 items-start">
              <FileText className="h-5 w-5 text-primary shrink-0" />
              <div><div className="font-medium">{t("settings.tabs.documents")}</div>
              <p className="text-sm text-muted-foreground">{t("settings.tabs.documentsHint")}</p></div>
            </CardContent>
          </Card>
        </Link>
      </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MyProfileCard() {
  const { user } = useAuthHook();
  const { t } = useTranslation();
  if (!user) return null;
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{t("profile.title")}</CardTitle></CardHeader>
      <CardContent>
        <ProfileForm userId={user.id} ownerId={user.id} />
      </CardContent>
    </Card>
  );
}

