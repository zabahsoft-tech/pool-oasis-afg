import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Save, Send, Undo2, ExternalLink, Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { fetchDraftLanding, saveDraft, publishLanding, revertDraft } from "@/lib/landing/api";
import type { LandingContent } from "@/lib/landing/types";
import { ICON_OPTIONS } from "@/lib/landing/types";
import { DEFAULT_LANDING } from "@/lib/landing/defaults";
import { LocalizedField } from "@/components/admin/landing/LocalizedField";
import { ImagePicker } from "@/components/admin/landing/ImagePicker";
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
  const [content, setContent] = useState<LandingContent | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [plans, setPlans] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    fetchDraftLanding().then((c) => {
      // If draft is empty, seed it from defaults so editor shows starter content
      const seeded = c && c.hero && c.hero.title ? c : DEFAULT_LANDING;
      setContent(seeded);
    }).catch(() => setContent(DEFAULT_LANDING));
    supabase.from("plans").select("id, name").is("archived_at", null)
      .then(({ data }) => setPlans((data as any) || []));
  }, []);

  if (!content) return <div className="p-6"><Loader2 className="h-5 w-5 animate-spin" /></div>;

  const c = content;
  const set = (updater: (d: LandingContent) => void) => {
    const next = JSON.parse(JSON.stringify(c)) as LandingContent;
    updater(next);
    setContent(next);
  };

  async function handleSave() {
    setSaving(true);
    try { await saveDraft(c); toast.success("Draft saved"); }
    catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  }
  async function handlePublish() {
    setPublishing(true);
    try { await saveDraft(c); await publishLanding(); toast.success("Published"); }
    catch (e: any) { toast.error(e.message); }
    finally { setPublishing(false); }
  }
  async function handleRevert() {
    if (!confirm("Discard draft and revert to last published?")) return;
    try { await revertDraft(); const fresh = await fetchDraftLanding(); setContent(fresh.hero?.title ? fresh : DEFAULT_LANDING); toast.success("Reverted"); }
    catch (e: any) { toast.error(e.message); }
  }

  const uid = () => crypto.randomUUID();

  return (
    <div className="container max-w-5xl py-6 space-y-6">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b -mx-6 px-6 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Landing Page CMS</h1>
          <p className="text-sm text-muted-foreground">Edit your public landing page. Changes are saved as draft until you publish.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/?preview=draft" target="_blank"><ExternalLink className="h-4 w-4 mr-1" />Preview draft</Link>
          </Button>
          <Button variant="outline" size="sm" onClick={handleRevert}><Undo2 className="h-4 w-4 mr-1" />Revert</Button>
          <Button variant="outline" size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}Save draft
          </Button>
          <Button size="sm" onClick={handlePublish} disabled={publishing}>
            {publishing ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}Publish
          </Button>
        </div>
      </div>

      {/* HERO */}
      <Card>
        <CardHeader><CardTitle>Hero</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label="Eyebrow" value={c.hero.eyebrow} onChange={(v) => set((d) => { d.hero.eyebrow = v; })} />
          <LocalizedField label="Title" value={c.hero.title} onChange={(v) => set((d) => { d.hero.title = v; })} />
          <LocalizedField label="Subtitle" value={c.hero.subtitle} onChange={(v) => set((d) => { d.hero.subtitle = v; })} multiline />
          <div>
            <Label className="text-xs">Hero image</Label>
            <div className="mt-1"><ImagePicker value={c.hero.image} onChange={(v) => set((d) => { d.hero.image = v; })} section="hero" /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 border rounded-md p-3">
              <div className="text-xs font-semibold">Primary CTA</div>
              <LocalizedField label="Label" value={c.hero.primaryCta.label} onChange={(v) => set((d) => { d.hero.primaryCta.label = v; })} />
              <div>
                <Label className="text-xs">Link</Label>
                <Input value={c.hero.primaryCta.href} onChange={(e) => set((d) => { d.hero.primaryCta.href = e.target.value; })} />
              </div>
            </div>
            <div className="space-y-2 border rounded-md p-3">
              <div className="text-xs font-semibold">Secondary CTA</div>
              <LocalizedField label="Label" value={c.hero.secondaryCta.label} onChange={(v) => set((d) => { d.hero.secondaryCta.label = v; })} />
              <div>
                <Label className="text-xs">Link</Label>
                <Input value={c.hero.secondaryCta.href} onChange={(e) => set((d) => { d.hero.secondaryCta.href = e.target.value; })} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* FEATURES */}
      <Card>
        <CardHeader><CardTitle>Features</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label="Section title" value={c.features.title} onChange={(v) => set((d) => { d.features.title = v; })} />
          <LocalizedField label="Section subtitle" value={c.features.subtitle} onChange={(v) => set((d) => { d.features.subtitle = v; })} />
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
                  <Label className="text-xs">Icon</Label>
                  <Select value={f.icon} onValueChange={(v) => set((d) => { d.features.items[i].icon = v; })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ICON_OPTIONS.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <LocalizedField label="Title" value={f.title} onChange={(v) => set((d) => { d.features.items[i].title = v; })} />
                <LocalizedField label="Description" value={f.description} onChange={(v) => set((d) => { d.features.items[i].description = v; })} multiline />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.features.items.push({ id: uid(), icon: "Sparkles", title: empty(), description: empty() }); })}>
              <Plus className="h-3 w-3 mr-1" />Add feature
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* PRICING */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Pricing</CardTitle>
          <Switch checked={c.pricing.enabled} onCheckedChange={(v) => set((d) => { d.pricing.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label="Section title" value={c.pricing.title} onChange={(v) => set((d) => { d.pricing.title = v; })} />
          <LocalizedField label="Section subtitle" value={c.pricing.subtitle} onChange={(v) => set((d) => { d.pricing.subtitle = v; })} />
          <div>
            <Label className="text-xs">Visible plans (in order). Leave empty to show all active plans.</Label>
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
            <Label className="text-xs">Highlighted plan</Label>
            <Select value={c.pricing.highlightedPlanId || "__none"} onValueChange={(v) => set((d) => { d.pricing.highlightedPlanId = v === "__none" ? null : v; })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">None</SelectItem>
                {plans.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* TESTIMONIALS */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Testimonials</CardTitle>
          <Switch checked={c.testimonials.enabled} onCheckedChange={(v) => set((d) => { d.testimonials.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label="Section title" value={c.testimonials.title} onChange={(v) => set((d) => { d.testimonials.title = v; })} />
          <div className="space-y-3">
            {c.testimonials.items.map((t, i) => (
              <div key={t.id} className="border rounded-md p-3 space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.testimonials.items = move(d.testimonials.items, i, -1); })}><ArrowUp className="h-3 w-3" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.testimonials.items = move(d.testimonials.items, i, 1); })}><ArrowDown className="h-3 w-3" /></Button>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => set((d) => { d.testimonials.items.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                </div>
                <LocalizedField label="Quote" value={t.quote} onChange={(v) => set((d) => { d.testimonials.items[i].quote = v; })} multiline />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Author</Label>
                    <Input value={t.author} onChange={(e) => set((d) => { d.testimonials.items[i].author = e.target.value; })} />
                  </div>
                  <div>
                    <Label className="text-xs">Avatar</Label>
                    <ImagePicker value={t.avatar} onChange={(v) => set((d) => { d.testimonials.items[i].avatar = v; })} section="testimonials" />
                  </div>
                </div>
                <LocalizedField label="Role" value={t.role} onChange={(v) => set((d) => { d.testimonials.items[i].role = v; })} />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.testimonials.items.push({ id: uid(), quote: empty(), author: "", role: empty(), avatar: "" }); })}>
              <Plus className="h-3 w-3 mr-1" />Add testimonial
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* LOGOS */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Partner logos</CardTitle>
          <Switch checked={c.logos.enabled} onCheckedChange={(v) => set((d) => { d.logos.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label="Section title" value={c.logos.title} onChange={(v) => set((d) => { d.logos.title = v; })} />
          <div className="space-y-2">
            {c.logos.items.map((l, i) => (
              <div key={l.id} className="border rounded-md p-3 flex items-center gap-3 bg-muted/30">
                <ImagePicker value={l.image} onChange={(v) => set((d) => { d.logos.items[i].image = v; })} section="logos" />
                <Input placeholder="Alt text" value={l.alt} onChange={(e) => set((d) => { d.logos.items[i].alt = e.target.value; })} />
                <Button size="icon" variant="ghost" onClick={() => set((d) => { d.logos.items.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.logos.items.push({ id: uid(), image: "", alt: "" }); })}>
              <Plus className="h-3 w-3 mr-1" />Add logo
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* FAQ */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>FAQ</CardTitle>
          <Switch checked={c.faq.enabled} onCheckedChange={(v) => set((d) => { d.faq.enabled = v; })} />
        </CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label="Section title" value={c.faq.title} onChange={(v) => set((d) => { d.faq.title = v; })} />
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
                <LocalizedField label="Question" value={q.q} onChange={(v) => set((d) => { d.faq.items[i].q = v; })} />
                <LocalizedField label="Answer" value={q.a} onChange={(v) => set((d) => { d.faq.items[i].a = v; })} multiline />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.faq.items.push({ id: uid(), q: empty(), a: empty() }); })}>
              <Plus className="h-3 w-3 mr-1" />Add question
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* FOOTER */}
      <Card>
        <CardHeader><CardTitle>Footer</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <LocalizedField label="Tagline" value={c.footer.tagline} onChange={(v) => set((d) => { d.footer.tagline = v; })} multiline />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Email</Label>
              <Input type="email" placeholder="hello@example.com" value={c.footer.email} onChange={(e) => set((d) => { d.footer.email = e.target.value; })} />
            </div>
            <div>
              <Label className="text-xs">Phone</Label>
              <Input placeholder="+93 70 000 0000" value={c.footer.phone} onChange={(e) => set((d) => { d.footer.phone = e.target.value; })} />
            </div>
            <div>
              <Label className="text-xs">WhatsApp</Label>
              <Input placeholder="+93 70 000 0000" value={c.footer.whatsapp} onChange={(e) => set((d) => { d.footer.whatsapp = e.target.value; })} />
            </div>
            <div>
              <Label className="text-xs">Map URL (optional)</Label>
              <Input placeholder="https://maps.google.com/..." value={c.footer.mapUrl} onChange={(e) => set((d) => { d.footer.mapUrl = e.target.value; })} />
            </div>
          </div>
          <LocalizedField label="Address" value={c.footer.address} onChange={(v) => set((d) => { d.footer.address = v; })} />
          <LocalizedField label="Business hours" value={c.footer.hours} onChange={(v) => set((d) => { d.footer.hours = v; })} />
          <div className="space-y-3">
            <Label className="text-xs">Link columns</Label>
            {c.footer.columns.map((col, ci) => (
              <div key={col.id} className="border rounded-md p-3 space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <LocalizedField label="Column title" value={col.title} onChange={(v) => set((d) => { d.footer.columns[ci].title = v; })} />
                  <Button size="icon" variant="ghost" onClick={() => set((d) => { d.footer.columns.splice(ci, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                </div>
                {col.links.map((l, li) => (
                  <div key={l.id} className="flex items-center gap-2">
                    <div className="flex-1"><LocalizedField label="Label" value={l.label} onChange={(v) => set((d) => { d.footer.columns[ci].links[li].label = v; })} /></div>
                    <div className="flex-1">
                      <Label className="text-xs">URL</Label>
                      <Input value={l.href} onChange={(e) => set((d) => { d.footer.columns[ci].links[li].href = e.target.value; })} />
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => set((d) => { d.footer.columns[ci].links.splice(li, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" onClick={() => set((d) => { d.footer.columns[ci].links.push({ id: uid(), label: empty(), href: "" }); })}>
                  <Plus className="h-3 w-3 mr-1" />Add link
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.footer.columns.push({ id: uid(), title: empty(), links: [] }); })}>
              <Plus className="h-3 w-3 mr-1" />Add column
            </Button>
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Social links</Label>
            {c.footer.social.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <Input placeholder="Platform (e.g. Twitter)" value={s.platform} onChange={(e) => set((d) => { d.footer.social[i].platform = e.target.value; })} />
                <Input placeholder="URL" value={s.href} onChange={(e) => set((d) => { d.footer.social[i].href = e.target.value; })} />
                <Button size="icon" variant="ghost" onClick={() => set((d) => { d.footer.social.splice(i, 1); })}><Trash2 className="h-3 w-3 text-destructive" /></Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set((d) => { d.footer.social.push({ id: uid(), platform: "", href: "" }); })}>
              <Plus className="h-3 w-3 mr-1" />Add social
            </Button>
          </div>
          <LocalizedField label="Copyright" value={c.footer.copyright} onChange={(v) => set((d) => { d.footer.copyright = v; })} />
        </CardContent>
      </Card>
    </div>
  );
}
