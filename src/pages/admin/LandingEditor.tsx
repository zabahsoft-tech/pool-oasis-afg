import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhoneFields } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Save, Send, Undo2, ExternalLink, Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { fetchDraftLanding, saveDraft, publishLanding, revertDraft, removeUnusedLandingMedia } from "@/lib/landing/api";
import type { LandingContent } from "@/lib/landing/types";
import { ICON_OPTIONS } from "@/lib/landing/types";
import { DEFAULT_LANDING } from "@/lib/landing/defaults";
import { LocalizedField } from "@/components/admin/landing/LocalizedField";
import { ImagePicker } from "@/components/admin/landing/ImagePicker";
import { validateContactSettings, telegramChannelUrl } from "@/lib/websiteContact";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";

const empty = <T,>(): T => ({} as T);

function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export default function LandingEditor() {
  const { t } = useTranslation();
  const [content, setContent] = useState<LandingContent | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [plans, setPlans] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    fetchDraftLanding().then((c) => {
      const seeded = c && c.hero && c.hero.title ? c : DEFAULT_LANDING;
      setContent(seeded);
    }).catch(() => setContent(DEFAULT_LANDING));
    supabase.from("plans").select("id, name").is("archived_at", null).neq("code", "free")
      .then(({ data }) => setPlans((data as any) || []));
  }, []);

  if (!content) return (
    <div className="w-full py-2 space-y-4">
      <Card><CardContent className="p-6 space-y-3">
        <div className="h-7 w-48 bg-muted animate-pulse rounded" />
        <div className="h-3 w-72 bg-muted animate-pulse rounded" />
      </CardContent></Card>
      <Card><CardContent className="p-6 space-y-3">
        <div className="h-4 w-32 bg-muted animate-pulse rounded" />
        <div className="h-10 w-full bg-muted animate-pulse rounded" />
        <div className="h-10 w-full bg-muted animate-pulse rounded" />
        <div className="h-24 w-full bg-muted animate-pulse rounded" />
      </CardContent></Card>
    </div>
  );

  const c = content;
  const set = (updater: (d: LandingContent) => void) => {
    const next = JSON.parse(JSON.stringify(c)) as LandingContent;
    updater(next);
    setContent(next);
  };

  const telegramLink = telegramChannelUrl(c.telegram.url);
  const telegramOk = !c.telegram.url.trim() || !!telegramLink;
  // The link is stored in its clean https://t.me/... form so every page draws the same QR code.
  const prepared = (): LandingContent => ({ ...c, footer: normalizePhoneFields(c.footer), telegram: { ...c.telegram, url: telegramLink ?? "" } });

  async function handleSave() {
    if (!validateContactSettings(c.footer)) { toast.error(t("websiteContact.settingsInvalid")); return; }
    if (!telegramOk) { toast.error(t("telegramChannel.invalid")); return; }
    setSaving(true);
    try { await saveDraft(prepared()); toast.success(t("landingEditor.draftSaved")); }
    catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  }
  async function handlePublish() {
    if (!validateContactSettings(c.footer)) { toast.error(t("websiteContact.settingsInvalid")); return; }
    if (!telegramOk) { toast.error(t("telegramChannel.invalid")); return; }
    setPublishing(true);
    try {
      const live = prepared();
      await saveDraft(live); await publishLanding(); toast.success(t("landingEditor.published"));
      // Withdrawn photos are deleted so their old links stop working.
      try { await removeUnusedLandingMedia(live); } catch { toast.warning(t("landingEditor.cleanupFailed")); }
    }
    catch (e: any) { toast.error(e.message); }
    finally { setPublishing(false); }
  }
  async function handleRevert() {
    if (!confirm(t("landingEditor.confirmRevert"))) return;
    try { await revertDraft(); const fresh = await fetchDraftLanding(); setContent(fresh.hero?.title ? fresh : DEFAULT_LANDING); toast.success(t("landingEditor.reverted"));
      if (fresh.hero?.title) { try { await removeUnusedLandingMedia(fresh); } catch { toast.warning(t("landingEditor.cleanupFailed")); } }
    }
    catch (e: any) { toast.error(e.message); }
  }

  const uid = () => crypto.randomUUID();

  return (
    <div className="w-full py-2 space-y-6">
      <div className="sticky top-0 z-10 surface-glass border-b -mx-4 px-4 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("landingEditor.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("landingEditor.description")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/?preview=draft" target="_blank"><ExternalLink className="h-4 w-4 me-1" />{t("landingEditor.previewDraft")}</Link>
          </Button>
          <Button variant="outline" size="sm" onClick={handleRevert}><Undo2 className="h-4 w-4 me-1" />{t("landingEditor.revert")}</Button>
          <Button variant="outline" size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin me-1" /> : <Save className="h-4 w-4 me-1" />}{t("landingEditor.saveDraft")}
          </Button>
          <Button size="sm" onClick={handlePublish} disabled={publishing}>
            {publishing ? <Loader2 className="h-4 w-4 animate-spin me-1" /> : <Send className="h-4 w-4 me-1" />}{t("landingEditor.publish")}
          </Button>
        </div>
      </div>

      {/* HERO */}
      <Card>
        <CardHeader><CardTitle>{t("landingEditor.hero")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label={t("landingEditor.eyebrow")} value={c.hero.eyebrow} onChange={(v) => set((d) => { d.hero.eyebrow = v; })} />
          <LocalizedField label={t("landingEditor.fieldTitle")} value={c.hero.title} onChange={(v) => set((d) => { d.hero.title = v; })} />
          <LocalizedField label={t("landingEditor.subtitle")} value={c.hero.subtitle} onChange={(v) => set((d) => { d.hero.subtitle = v; })} multiline />
          <div>
            <Label className="text-xs">{t("landingEditor.heroImage")}</Label>
            <div className="mt-1"><ImagePicker value={c.hero.image} onChange={(v) => set((d) => { d.hero.image = v; })} section="hero" /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 border rounded-md p-3">
              <div className="text-xs font-semibold">{t("landingEditor.primaryCta")}</div>
              <LocalizedField label={t("landingEditor.label")} value={c.hero.primaryCta.label} onChange={(v) => set((d) => { d.hero.primaryCta.label = v; })} />
              <div>
                <Label className="text-xs">{t("landingEditor.link")}</Label>
                <Input value={c.hero.primaryCta.href} onChange={(e) => set((d) => { d.hero.primaryCta.href = e.target.value; })} />
              </div>
            </div>
            <div className="space-y-2 border rounded-md p-3">
              <div className="text-xs font-semibold">{t("landingEditor.secondaryCta")}</div>
              <LocalizedField label={t("landingEditor.label")} value={c.hero.secondaryCta.label} onChange={(v) => set((d) => { d.hero.secondaryCta.label = v; })} />
              <div>
                <Label className="text-xs">{t("landingEditor.link")}</Label>
                <Input value={c.hero.secondaryCta.href} onChange={(e) => set((d) => { d.hero.secondaryCta.href = e.target.value; })} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* FEATURES */}
      <Card>
        <CardHeader><CardTitle>{t("landingEditor.features")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label={t("landingEditor.sectionTitle")} value={c.features.title} onChange={(v) => set((d) => { d.features.title = v; })} />
          <LocalizedField label={t("landingEditor.sectionSubtitle")} value={c.features.subtitle} onChange={(v) => set((d) => { d.features.subtitle = v; })} />
          <div className="space-y-3">
            {c.features.items.map((f, i) => (
              <div key={f.id} className="border rounded-md p-3 space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.features.items = move(d.features.items, i, -1); })}><ArrowUp className="h-3 w-3" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.features.items = move(d.features.items, i, 1); })}><ArrowDown className="h-3 w-3" /></Button>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => set((d) => { d.features.items.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                </div>
                <div>
                  <Label className="text-xs">{t("landingEditor.icon")}</Label>
                  <Select value={f.icon} onValueChange={(v) => set((d) => { d.features.items[i].icon = v; })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ICON_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <LocalizedField label={t("landingEditor.fieldTitle")} value={f.title} onChange={(v) => set((d) => { d.features.items[i].title = v; })} />
                <LocalizedField label={t("landingEditor.description2")} value={f.description} onChange={(v) => set((d) => { d.features.items[i].description = v; })} multiline />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.features.items.push({ id: uid(), icon: "Sparkles", title: empty(), description: empty() }); })}>
              <Plus className="h-3 w-3 me-1" />{t("landingEditor.addFeature")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* PRICING */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("landingEditor.pricing")}</CardTitle>
          <Switch checked={c.pricing.enabled} onCheckedChange={(v) => set((d) => { d.pricing.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label={t("landingEditor.sectionTitle")} value={c.pricing.title} onChange={(v) => set((d) => { d.pricing.title = v; })} />
          <LocalizedField label={t("landingEditor.sectionSubtitle")} value={c.pricing.subtitle} onChange={(v) => set((d) => { d.pricing.subtitle = v; })} />
          <div>
            <Label className="text-xs">{t("landingEditor.visiblePlansHelp")}</Label>
            <div className="mt-2 space-y-1">
              {plans.map((p) => {
                const checked = c.pricing.visiblePlanIds.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={checked} onChange={(e) => set((d) => {
                      if (e.target.checked) d.pricing.visiblePlanIds.push(p.id);
                      else d.pricing.visiblePlanIds = d.pricing.visiblePlanIds.filter((x) => x !== p.id);
                    })} />
                    {p.name}
                  </label>
                );
              })}
            </div>
          </div>
          <div>
            <Label className="text-xs">{t("landingEditor.highlightedPlan")}</Label>
            <Select value={c.pricing.highlightedPlanId || "__none"} onValueChange={(v) => set((d) => { d.pricing.highlightedPlanId = v === "__none" ? null : v; })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">{t("landingEditor.none")}</SelectItem>
                {plans.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* TESTIMONIALS */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("landingEditor.testimonials")}</CardTitle>
          <Switch checked={c.testimonials.enabled} onCheckedChange={(v) => set((d) => { d.testimonials.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label={t("landingEditor.sectionTitle")} value={c.testimonials.title} onChange={(v) => set((d) => { d.testimonials.title = v; })} />
          <div className="space-y-3">
            {c.testimonials.items.map((t2, i) => (
              <div key={t2.id} className="border rounded-md p-3 space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.testimonials.items = move(d.testimonials.items, i, -1); })}><ArrowUp className="h-3 w-3" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.testimonials.items = move(d.testimonials.items, i, 1); })}><ArrowDown className="h-3 w-3" /></Button>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => set((d) => { d.testimonials.items.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                </div>
                <LocalizedField label={t("landingEditor.quote")} value={t2.quote} onChange={(v) => set((d) => { d.testimonials.items[i].quote = v; })} multiline />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">{t("landingEditor.author")}</Label>
                    <Input value={t2.author} onChange={(e) => set((d) => { d.testimonials.items[i].author = e.target.value; })} />
                  </div>
                  <div>
                    <Label className="text-xs">{t("landingEditor.avatar")}</Label>
                    <ImagePicker value={t2.avatar} onChange={(v) => set((d) => { d.testimonials.items[i].avatar = v; })} section="testimonials" />
                  </div>
                </div>
                <LocalizedField label={t("landingEditor.role")} value={t2.role} onChange={(v) => set((d) => { d.testimonials.items[i].role = v; })} />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.testimonials.items.push({ id: uid(), quote: empty(), author: "", role: empty(), avatar: "" }); })}>
              <Plus className="h-3 w-3 me-1" />{t("landingEditor.addTestimonial")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* LOGOS */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("landingEditor.logos")}</CardTitle>
          <Switch checked={c.logos.enabled} onCheckedChange={(v) => set((d) => { d.logos.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label={t("landingEditor.sectionTitle")} value={c.logos.title} onChange={(v) => set((d) => { d.logos.title = v; })} />
          <div className="space-y-2">
            {c.logos.items.map((l, i) => (
              <div key={l.id} className="border rounded-md p-3 flex items-center gap-3 bg-muted/30">
                <ImagePicker value={l.image} onChange={(v) => set((d) => { d.logos.items[i].image = v; })} section="logos" />
                <Input placeholder={t("landingEditor.altText")} value={l.alt} onChange={(e) => set((d) => { d.logos.items[i].alt = e.target.value; })} />
                <Button size="icon" variant="ghost" onClick={() => set((d) => { d.logos.items.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.logos.items.push({ id: uid(), image: "", alt: "" }); })}>
              <Plus className="h-3 w-3 me-1" />{t("landingEditor.addLogo")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* FAQ */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("landingEditor.faq")}</CardTitle>
          <Switch checked={c.faq.enabled} onCheckedChange={(v) => set((d) => { d.faq.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label={t("landingEditor.sectionTitle")} value={c.faq.title} onChange={(v) => set((d) => { d.faq.title = v; })} />
          <div className="space-y-3">
            {c.faq.items.map((q, i) => (
              <div key={q.id} className="border rounded-md p-3 space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.faq.items = move(d.faq.items, i, -1); })}><ArrowUp className="h-3 w-3" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.faq.items = move(d.faq.items, i, 1); })}><ArrowDown className="h-3 w-3" /></Button>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => set((d) => { d.faq.items.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                </div>
                <LocalizedField label={t("landingEditor.question")} value={q.q} onChange={(v) => set((d) => { d.faq.items[i].q = v; })} />
                <LocalizedField label={t("landingEditor.answer")} value={q.a} onChange={(v) => set((d) => { d.faq.items[i].a = v; })} multiline />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.faq.items.push({ id: uid(), q: empty(), a: empty() }); })}>
              <Plus className="h-3 w-3 me-1" />{t("landingEditor.addQuestion")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* TELEGRAM */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div><CardTitle>{t("telegramChannel.settingsTitle")}</CardTitle><p className="mt-1.5 text-sm text-muted-foreground">{t("telegramChannel.settingsDescription")}</p></div>
          <Switch aria-label={t("telegramChannel.show")} checked={c.telegram.enabled} onCheckedChange={(v) => set((d) => { d.telegram.enabled = v; })} />
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <div>
              <Label htmlFor="telegram-url" className="text-xs">{t("telegramChannel.linkLabel")}</Label>
              <Input id="telegram-url" dir="ltr" inputMode="url" placeholder="https://t.me/your_channel" aria-invalid={!telegramOk} aria-describedby="telegram-url-help"
                className={telegramOk ? "" : "border-destructive focus-visible:ring-destructive"}
                value={c.telegram.url} onChange={(e) => set((d) => { d.telegram.url = e.target.value; })} />
              <p id="telegram-url-help" className={`mt-1 text-xs ${telegramOk ? "text-muted-foreground" : "text-destructive"}`}>{telegramOk ? t("telegramChannel.linkHelp") : t("telegramChannel.invalid")}</p>
            </div>
            <LocalizedField label={t("landingEditor.sectionTitle")} value={c.telegram.title} onChange={(v) => set((d) => { d.telegram.title = v; })} />
            <LocalizedField label={t("landingEditor.sectionSubtitle")} value={c.telegram.subtitle} onChange={(v) => set((d) => { d.telegram.subtitle = v; })} multiline />
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="text-xs font-medium text-muted-foreground">{t("telegramChannel.preview")}</div>
            {telegramLink ? (
              <div className="rounded-2xl border p-3" style={{ background: "#ffffff" }}><QRCodeSVG value={telegramLink} size={148} level="M" marginSize={1} fgColor="#0f172a" bgColor="#ffffff" title={t("telegramChannel.qrAlt")} /></div>
            ) : (
              <div className="flex h-[174px] w-[174px] items-center justify-center rounded-2xl border border-dashed p-4 text-center text-xs text-muted-foreground">{t("telegramChannel.previewEmpty")}</div>
            )}
            {telegramLink && <bdi dir="ltr" className="max-w-[174px] break-all text-center text-xs text-muted-foreground">{telegramLink}</bdi>}
          </div>
        </CardContent>
      </Card>

      {/* FOOTER */}
      <Card>
        <CardHeader><CardTitle>{t("websiteContact.settingsTitle")}</CardTitle><p className="text-sm text-muted-foreground">{t("websiteContact.settingsDescription")}</p></CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label={t("landingEditor.tagline")} value={c.footer.tagline} onChange={(v) => set((d) => { d.footer.tagline = v; })} multiline />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{t("landingEditor.email")}</Label>
              <Input type="email" placeholder={t("landingEditor.emailPlaceholder")} value={c.footer.email} onChange={(e) => set((d) => { d.footer.email = e.target.value; })} />
            </div>
            <div>
              <Label className="text-xs">{t("landingEditor.phone")}</Label>
              <PhoneInput placeholder={t("landingEditor.phonePlaceholder")} value={c.footer.phone} onChange={(e) => set((d) => { d.footer.phone = e.target.value; })} />
            </div>
            <div>
              <Label className="text-xs">{t("landingEditor.whatsapp")}</Label>
              <PhoneInput placeholder={t("landingEditor.phonePlaceholder")} value={c.footer.whatsapp} onChange={(e) => set((d) => { d.footer.whatsapp = e.target.value; })} />
            </div>
            <div>
              <Label className="text-xs">{t("landingEditor.mapUrl")}</Label>
              <Input placeholder={t("landingEditor.mapUrlPlaceholder")} value={c.footer.mapUrl} onChange={(e) => set((d) => { d.footer.mapUrl = e.target.value; })} />
            </div>
          </div>
          <LocalizedField label={t("landingEditor.address")} value={c.footer.address} onChange={(v) => set((d) => { d.footer.address = v; })} />
          <LocalizedField label={t("landingEditor.businessHours")} value={c.footer.hours} onChange={(v) => set((d) => { d.footer.hours = v; })} />
          <div className="space-y-3">
            <Label className="text-xs">{t("landingEditor.linkColumns")}</Label>
            {c.footer.columns.map((col, ci) => (
              <div key={col.id} className="border rounded-md p-3 space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <LocalizedField label={t("landingEditor.columnTitle")} value={col.title} onChange={(v) => set((d) => { d.footer.columns[ci].title = v; })} />
                  <Button size="icon" variant="ghost" onClick={() => set((d) => { d.footer.columns.splice(ci, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                </div>
                {col.links.map((l, li) => (
                  <div key={l.id} className="flex items-center gap-2">
                    <div className="flex-1"><LocalizedField label={t("landingEditor.label")} value={l.label} onChange={(v) => set((d) => { d.footer.columns[ci].links[li].label = v; })} /></div>
                    <div className="flex-1">
                      <Label className="text-xs">{t("landingEditor.url")}</Label>
                      <Input value={l.href} onChange={(e) => set((d) => { d.footer.columns[ci].links[li].href = e.target.value; })} />
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.footer.columns[ci].links.splice(li, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => set((d) => { d.footer.columns[ci].links.push({ id: uid(), label: empty(), href: "" }); })}>
                  <Plus className="h-3 w-3 me-1" />{t("landingEditor.addLink")}
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.footer.columns.push({ id: uid(), title: empty(), links: [] }); })}>
              <Plus className="h-3 w-3 me-1" />{t("landingEditor.addColumn")}
            </Button>
          </div>
          <div className="space-y-2">
            <Label className="text-xs">{t("landingEditor.socialLinks")}</Label>
            {c.footer.social.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <Input placeholder={t("landingEditor.platformPlaceholder")} value={s.platform} onChange={(e) => set((d) => { d.footer.social[i].platform = e.target.value; })} />
                <Input placeholder={t("landingEditor.urlPlaceholder")} value={s.href} onChange={(e) => set((d) => { d.footer.social[i].href = e.target.value; })} />
                <Button size="icon" variant="ghost" onClick={() => set((d) => { d.footer.social.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.footer.social.push({ id: uid(), platform: "", href: "" }); })}>
              <Plus className="h-3 w-3 me-1" />{t("landingEditor.addSocial")}
            </Button>
          </div>
          <LocalizedField label={t("landingEditor.copyright")} value={c.footer.copyright} onChange={(v) => set((d) => { d.footer.copyright = v; })} />
        </CardContent>
      </Card>
    </div>
  );
}
