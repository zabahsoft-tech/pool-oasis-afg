import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { SiteImage, SITE_MEDIA_BUCKET } from "./SiteImage";
import type { BlockProps, FieldDef } from "./types";
import { readLocal, setLocal, tr, type SiteLang } from "./i18n";

function ImageField({ value, onChange, tenantId }: { value?: string; onChange: (v: string) => void; tenantId: string }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (f: File) => {
    if (f.size > 10 * 1024 * 1024) { toast.error(t("site.editor.tooLarge")); return; }
    setBusy(true);
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${tenantId}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const { error } = await supabase.storage.from(SITE_MEDIA_BUCKET).upload(path, f, { contentType: f.type });
    setBusy(false);
    if (error) { toast.error(t("site.editor.uploadFailed")); return; }
    onChange(`media:${path}`);
  };
  return (
    <div className="flex items-center gap-2">
      <SiteImage src={value} className="h-14 w-20 shrink-0 rounded-md border" />
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => ref.current?.click()}><ImagePlus className="h-4 w-4 me-1" />{busy ? t("site.editor.uploading") : t("site.editor.upload")}</Button>
      {value && <Button type="button" size="icon" variant="ghost" onClick={() => onChange("")} aria-label={t("site.editor.remove")}><X className="h-4 w-4" /></Button>}
    </div>
  );
}

export function FieldEditor({ fields, values, onChange, tenantId, lang = "en", mainLang = "en" }: { fields: FieldDef[]; values: BlockProps; onChange: (v: BlockProps) => void; tenantId: string; lang?: SiteLang; mainLang?: SiteLang }) {
  const { t } = useTranslation();
  const set = (k: string, v: unknown) => onChange({ ...values, [k]: v });
  return (
    <div className="space-y-4">
      {fields.map((f) => {
        const label = t(`site.fields.${f.key}`, f.key);
        const v = values[f.key];
        if (f.type === "list") {
          const items: BlockProps[] = Array.isArray(v) ? v : [];
          return (
            <div key={f.key} className="space-y-2">
              <Label>{label}</Label>
              {items.map((it, i) => (
                <div key={i} className="space-y-2 rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground"><bdi>#{i + 1}</bdi>
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => set(f.key, items.filter((_, j) => j !== i))} aria-label={t("site.editor.remove")}><Trash2 className="h-3.5 w-3.5" /></Button></div>
                  <FieldEditor fields={f.fields ?? []} values={it} tenantId={tenantId} lang={lang} mainLang={mainLang} onChange={(nv) => set(f.key, items.map((x, j) => (j === i ? nv : x)))} />
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => set(f.key, [...items, {}])}><Plus className="h-4 w-4 me-1" />{t("site.editor.addItem")}</Button>
            </div>
          );
        }
        return (
          <div key={f.key} className="space-y-1.5">
            <Label className="text-xs">{label}</Label>
            {/(^|_)phone$/.test(f.key) ? <PhoneInput value={typeof v === "string" ? v : ""} onChange={e => set(f.key, e.target.value)} /> : f.type === "textarea" || f.type === "text" ? (() => {
                const cur = readLocal(v, lang, mainLang); const hint = lang !== mainLang ? String(tr(v, mainLang, mainLang) ?? "") : "";
                const onT = (nv: string) => set(f.key, setLocal(v, lang, mainLang, nv));
                return f.type === "textarea" ? <Textarea rows={3} value={cur} placeholder={hint} onChange={(e) => onT(e.target.value)} /> : <Input value={cur} placeholder={hint} onChange={(e) => onT(e.target.value)} />;
              })()
              : f.type === "image" ? <ImageField value={v} tenantId={tenantId} onChange={(nv) => set(f.key, nv)} />
              : f.type === "date" ? <Input type="date" dir="ltr" value={v ?? ""} onChange={(e) => set(f.key, e.target.value)} />
              : f.type === "number" ? <Input type="number" dir="ltr" min={1} value={v ?? ""} onChange={(e) => set(f.key, Number(e.target.value) || 1)} />
              : f.type === "select" ? <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={v ?? f.options?.[0]} onChange={(e) => set(f.key, e.target.value)}>{(f.options ?? []).map((o) => <option key={o} value={o}>{t(`site.social.${o}`, o)}</option>)}</select>
              : <Input dir="ltr" value={v ?? ""} placeholder={t("site.editor.linkHint")} onChange={(e) => set(f.key, e.target.value)} />}
          </div>
        );
      })}
    </div>
  );
}
