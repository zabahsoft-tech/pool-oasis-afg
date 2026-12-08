import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Save, Palette } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ImagePicker } from "@/components/admin/landing/ImagePicker";
import { BrandLogo } from "@/components/BrandLogo";
import { FormSkeleton } from "@/components/skeletons/Skeletons";

type Form = {
  brand_name: string;
  brand_short_name: string;
  logo_url: string;
  logo_dark_url: string;
  favicon_url: string;
  og_image_url: string;
  primary_color: string;
  support_email: string;
  support_phone: string;
};

const EMPTY: Form = {
  brand_name: "", brand_short_name: "", logo_url: "", logo_dark_url: "",
  favicon_url: "", og_image_url: "", primary_color: "", support_email: "", support_phone: "",
};

export default function Branding() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["platform-branding-edit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_settings")
        .select("brand_name, brand_short_name, logo_url, logo_dark_url, favicon_url, og_image_url, primary_color, support_email, support_phone")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      brand_name: data.brand_name ?? "",
      brand_short_name: data.brand_short_name ?? "",
      logo_url: data.logo_url ?? "",
      logo_dark_url: data.logo_dark_url ?? "",
      favicon_url: data.favicon_url ?? "",
      og_image_url: data.og_image_url ?? "",
      primary_color: data.primary_color ?? "",
      support_email: data.support_email ?? "",
      support_phone: data.support_phone ?? "",
    });
  }, [data]);

  const update = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSave() {
    setSaving(true);
    try {
      const { error } = await (supabase.rpc as any)("set_branding", {
        _brand_name: form.brand_name,
        _brand_short_name: form.brand_short_name,
        _logo_url: form.logo_url,
        _logo_dark_url: form.logo_dark_url,
        _favicon_url: form.favicon_url,
        _og_image_url: form.og_image_url,
        _primary_color: form.primary_color,
        _support_email: form.support_email,
        _support_phone: normalizePhone(form.support_phone),
      });
      if (error) throw error;
      toast.success(t("branding.saved", "Branding saved"));
      await qc.invalidateQueries({ queryKey: ["platform-branding"] });
      await qc.invalidateQueries({ queryKey: ["platform-branding-edit"] });
    } catch (e: any) {
      toast.error(e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full py-2 space-y-6">
      <div className="sticky top-0 z-10 surface-glass border-b -mx-4 px-4 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 py-3 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("branding.title", "Branding")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("branding.subtitle", "System name, logo, favicon and primary color — applied platform-wide.")}
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving || isLoading} size="sm">
          {saving ? <Loader2 className="h-4 w-4 animate-spin me-1" /> : <Save className="h-4 w-4 me-1" />}
          {t("common.save", "Save")}
        </Button>
      </div>

      {isLoading ? (
        <>
          <Card><CardContent className="p-6"><FormSkeleton rows={4} /></CardContent></Card>
          <Card><CardContent className="p-6"><FormSkeleton rows={4} /></CardContent></Card>
          <Card><CardContent className="p-6"><FormSkeleton rows={2} /></CardContent></Card>
        </>
      ) : (
        <>
          {/* IDENTITY */}
          <Card>
            <CardHeader><CardTitle>{t("branding.identity", "Identity")}</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">{t("branding.brandName", "Brand name")}</Label>
                <Input value={form.brand_name} placeholder="AquaPool" onChange={(e) => update("brand_name", e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">{t("branding.shortName", "Short name (sidebar / browser tab)")}</Label>
                <Input value={form.brand_short_name} placeholder="AquaPool" onChange={(e) => update("brand_short_name", e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">{t("branding.supportEmail", "Support email")}</Label>
                <Input dir="ltr" className="text-start" type="email" value={form.support_email} placeholder="support@example.com" onChange={(e) => update("support_email", e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">{t("branding.supportPhone", "Support phone")}</Label>
                <PhoneInput dir="ltr" className="text-start" value={form.support_phone} placeholder="+93 70 000 0000" onChange={(e) => update("support_phone", e.target.value)} />
              </div>
            </CardContent>
          </Card>

          {/* LOGOS */}
          <Card>
            <CardHeader><CardTitle>{t("branding.logoFavicon", "Logo & favicon")}</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
                <BrandLogo size={48} />
                <div className="text-sm text-muted-foreground">{t("branding.livePreview", "Live preview of current logo tile")}</div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs">{t("branding.logo", "Logo (used in headers & sidebar)")}</Label>
                  <div className="mt-1"><ImagePicker value={form.logo_url} onChange={(v) => update("logo_url", v)} section="branding" /></div>
                </div>
                <div>
                  <Label className="text-xs">{t("branding.darkLogo", "Dark-mode logo (optional)")}</Label>
                  <div className="mt-1"><ImagePicker value={form.logo_dark_url} onChange={(v) => update("logo_dark_url", v)} section="branding" /></div>
                </div>
                <div>
                  <Label className="text-xs">{t("branding.favicon", "Favicon (square, .png/.ico)")}</Label>
                  <div className="mt-1"><ImagePicker value={form.favicon_url} onChange={(v) => update("favicon_url", v)} section="branding" /></div>
                </div>
                <div>
                  <Label className="text-xs">{t("branding.ogImage", "Social share image (1200×630)")}</Label>
                  <div className="mt-1"><ImagePicker value={form.og_image_url} onChange={(v) => update("og_image_url", v)} section="branding" /></div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* COLOR */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Palette className="h-4 w-4" />{t("branding.primaryColor", "Primary color")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={form.primary_color || "#0ea5e9"}
                  onChange={(e) => update("primary_color", e.target.value)}
                  className="h-10 w-14 rounded border bg-transparent cursor-pointer"
                  aria-label="Primary color"
                />
                <Input
                  value={form.primary_color}
                  placeholder="#0ea5e9"
                  onChange={(e) => update("primary_color", e.target.value)}
                  dir="ltr"
                  className="max-w-[200px] text-start"
                />
                {form.primary_color && (
                  <Button variant="ghost" size="sm" onClick={() => update("primary_color", "")}>
                    {t("common.reset", "Reset")}
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {t("branding.primaryColorHelp", "Applied to buttons, links, and accents across the app after saving.")}
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
