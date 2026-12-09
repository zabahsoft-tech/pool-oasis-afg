import { appDateTime } from '@/lib/dates/calendar';
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { useLogoUrl } from "@/lib/tenantLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, EyeOff, Globe, Monitor, Plus, Smartphone, Trash2, Upload, Check, AtSign, Mail } from "lucide-react";
import { BLOCKS, BLOCK_CATEGORIES, BLOCK_MAP } from "@/features/site/blocks";
import { SiteRenderer } from "@/features/site/SiteRenderer";
import { FieldEditor } from "@/features/site/FieldEditor";
import { blockOf, RECOMMENDED_LAYOUT, SLUG_RE, STARTER_PAGES } from "@/features/site/defaults";
import { LANG_LABEL, readSettings, SITE_LANGS, SOCIALS, socialUrl, type SiteLang, type SiteSettings } from "@/features/site/i18n";
import { normalizeUsername, usernameError } from "@/features/site/theme";
import { newId, type Block, type SiteContext } from "@/features/site/types";
import { normalizePhoneContent } from "@/lib/phone";

type PageRow = { id: string; slug: string; title: string; sort: number; show_in_nav: boolean; draft: Block[]; published: Block[] | null; seo_title: string | null; seo_description: string | null };

export default function WebsiteBuilder() {
  const { t, i18n } = useTranslation();
  const { tenant, refresh } = useAuth();
  const qc = useQueryClient();
  const tid = tenant?.id ?? "";
  const logo = useLogoUrl(tenant?.logo_url);

  const site = useQuery({
    queryKey: ["site-builder", tid], enabled: !!tid,
    queryFn: async () => {
      let { data: s } = await supabase.from("tenant_sites").select("*").eq("tenant_id", tid).maybeSingle();
      if (!s) { const ins = await supabase.from("tenant_sites").insert({ tenant_id: tid }).select().single(); s = ins.data; }
      let { data: pages } = await supabase.from("tenant_site_pages").select("*").eq("tenant_id", tid).order("sort");
      if (!pages?.length) {
        for (const [i, p] of STARTER_PAGES.entries()) {
          const { error } = await supabase.from("tenant_site_pages").insert({ tenant_id: tid, slug: p.slug, title: p.title, sort: i, draft: p.blocks.map(blockOf) as any });
          if (error) break; // plan page limit
        }
        ({ data: pages } = await supabase.from("tenant_site_pages").select("*").eq("tenant_id", tid).order("sort"));
      }
      return { site: s, pages: (pages ?? []) as unknown as PageRow[] };
    },
  });
  const live = useQuery({
    queryKey: ["site-builder-live", tid], enabled: !!tid,
    queryFn: async () => {
      const [pk, ss] = await Promise.all([
        supabase.from("packages").select("id,name,type,price,entries_included,duration_days,color").eq("tenant_id", tid).eq("active", true).order("price"),
        supabase.from("session_slots").select("name,starts_at,ends_at,gender_restriction").eq("tenant_id", tid).gt("starts_at", new Date().toISOString()).order("starts_at").limit(20),
      ]);
      return { packages: pk.data ?? [], sessions: (ss.data ?? []).map((s: any) => ({ ...s, gender: s.gender_restriction })) };
    },
  });
  const messages = useQuery({
    queryKey: ["site-messages", tid], enabled: !!tid,
    queryFn: async () => (await supabase.from("tenant_site_messages").select("*").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(200)).data ?? [],
  });

  const [pages, setPages] = useState<PageRow[]>([]);
  const [pageId, setPageId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [libOpen, setLibOpen] = useState(false);
  const [libCat, setLibCat] = useState<string>("hero");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (site.data) { setPages(site.data.pages); setPageId((p) => p ?? site.data.pages[0]?.id ?? null); } }, [site.data]);

  const [settings, setSettings] = useState<SiteSettings>(readSettings(null));
  const [editLang, setEditLang] = useState<SiteLang>("en");
  useEffect(() => { if (site.data?.site) { const st = readSettings((site.data.site as any).theme); setSettings(st); setEditLang(st.default_lang); } }, [site.data]);
  const saveSettings = async () => {
    let theme;
    try { theme = normalizePhoneContent({ ...(((site.data?.site as any)?.theme ?? {}) as object), ...settings }); }
    catch { toast.error(t("phoneValidation.invalid")); return; }
    const { error } = await supabase.from("tenant_sites").update({ theme: theme as any }).eq("tenant_id", tid);
    if (error) toast.error(t("site.editor.saveFailed")); else { toast.success(t("site.settings.saved")); qc.invalidateQueries({ queryKey: ["site-builder", tid] }); }
  };
  const page = pages.find((p) => p.id === pageId) ?? null;
  const blocks = page?.draft ?? [];
  const block = blocks.find((b) => b.id === selected) ?? null;

  const updatePage = (patch: Partial<PageRow>) => { if (!page) return; setPages((ps) => ps.map((p) => (p.id === page.id ? { ...p, ...patch } : p))); setDirty(true); };
  const setBlocks = (next: Block[]) => updatePage({ draft: next });

  // autosave drafts
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!dirty) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      let normalizedPages;
      try { normalizedPages = normalizePhoneContent(pages); } catch { return; }
      setSaving(true);
      const results = await Promise.all(normalizedPages.map((p) => supabase.from("tenant_site_pages").update({ draft: p.draft as any, title: p.title, slug: p.slug, sort: p.sort, show_in_nav: p.show_in_nav, seo_title: p.seo_title, seo_description: p.seo_description }).eq("id", p.id)));
      setSaving(false);
      if (results.some((r) => r.error)) toast.error(t("site.editor.saveFailed")); else setDirty(false);
    }, 800);
    return () => window.clearTimeout(timer.current);
  }, [pages, dirty, t]);

  const move = (id: string, d: -1 | 1) => { const i = blocks.findIndex((b) => b.id === id); const j = i + d; if (j < 0 || j >= blocks.length) return; const n = [...blocks]; [n[i], n[j]] = [n[j], n[i]]; setBlocks(n); };
  const addBlock = (type: string) => { const b = blockOf(type); const i = selected ? blocks.findIndex((x) => x.id === selected) + 1 : blocks.length; const n = [...blocks]; n.splice(i, 0, b); setBlocks(n); setSelected(b.id); setLibOpen(false); };

  const addPage = async () => {
    const title = t("site.editor.newPage"); let slug = "page"; let k = 1;
    while (pages.some((p) => p.slug === slug)) slug = `page-${++k}`;
    const { data, error } = await supabase.from("tenant_site_pages").insert({ tenant_id: tid, slug, title, sort: pages.length, draft: [blockOf("nav_pill"), blockOf("hero_minimal"), blockOf("footer_simple")] as any }).select().single();
    if (error) { toast.error(error.message.includes("site_page_limit") ? t("site.editor.pageLimit") : t("site.editor.saveFailed")); return; }
    setPages((ps) => [...ps, data as any]); setPageId(data.id);
  };
  const deletePage = async (p: PageRow) => {
    if (pages.length <= 1 || !confirm(t("site.editor.confirmDeletePage", { title: p.title }))) return;
    const { error } = await supabase.from("tenant_site_pages").delete().eq("id", p.id);
    if (error) { toast.error(t("site.editor.saveFailed")); return; }
    const rest = pages.filter((x) => x.id !== p.id); setPages(rest); setPageId(rest[0]?.id ?? null);
  };

  const publish = async (on: boolean) => {
    let normalizedPages;
    try { normalizedPages = normalizePhoneContent(pages); } catch { toast.error(t("phoneValidation.invalid")); return; }
    if (dirty) await new Promise((r) => setTimeout(r, 900));
    if (on) {
      const res = await Promise.all(normalizedPages.map((p) => supabase.from("tenant_site_pages").update({ published: p.draft as any }).eq("id", p.id)));
      if (res.some((r) => r.error)) { toast.error(t("site.editor.saveFailed")); return; }
    }
    const { error } = await supabase.from("tenant_sites").update({ published: on, published_at: on ? new Date().toISOString() : null }).eq("tenant_id", tid);
    if (error) { toast.error(t("site.editor.saveFailed")); return; }
    toast.success(on ? t("site.editor.published") : t("site.editor.unpublishedToast"));
    qc.invalidateQueries({ queryKey: ["site-builder", tid] });
  };

  // username
  const [uname, setUname] = useState(tenant?.username ?? "");
  useEffect(() => setUname(tenant?.username ?? ""), [tenant?.username]);
  const uErr = uname ? usernameError(uname) : "invalid";
  const changed = normalizeUsername(uname) !== (tenant?.username ?? "");
  const avail = useQuery({
    queryKey: ["username-available", normalizeUsername(uname)], enabled: changed && !uErr,
    queryFn: async () => (await supabase.rpc("username_available", { _username: normalizeUsername(uname) })).data as boolean,
  });
  const saveUsername = async () => {
    const { error } = await supabase.from("tenants").update({ username: normalizeUsername(uname) }).eq("id", tid);
    if (error) { toast.error(error.code === "23505" ? t("site.username.taken") : t("site.username.invalid")); return; }
    toast.success(t("site.username.saved")); await refresh?.();
  };

  const ctx: SiteContext = useMemo(() => ({
    tenant: { name: tenant?.name ?? "", username: tenant?.username ?? "", slug: tenant?.slug, logo_url: logo, brand_color: tenant?.brand_color, city: tenant?.city, phone: tenant?.phone, email: tenant?.email, address: tenant?.address },
    nav: pages.filter((p) => p.show_in_nav).map((p) => ({ slug: p.slug, title: p.title })),
    packages: (live.data?.packages ?? []) as any, sessions: (live.data?.sessions ?? []) as any, preview: true, currentSlug: page?.slug, socials: settings.socials, languages: settings.languages, lang: editLang, onLang: setEditLang,
  }), [tenant, logo, pages, live.data, page?.slug, settings, editLang]);

  if (site.isLoading || !tenant) return <div className="space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-[70vh] w-full" /></div>;
  const isPublished = !!site.data?.site?.published;
  const publicUrl = `/@${tenant.username}`;
  const unread = (messages.data ?? []).filter((m: any) => !m.read_at).length;

  return (
    <div dir={i18n.dir()} className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><Globe className="h-6 w-6 text-primary" />{t("site.title")}</h1>
          <p className="text-sm text-muted-foreground"><bdi dir="ltr">pool.zdb.af{publicUrl}</bdi> · <Badge variant={isPublished ? "default" : "secondary"}>{isPublished ? t("site.editor.live") : t("site.editor.draft")}</Badge> {saving ? t("site.editor.saving") : dirty ? t("site.editor.unsaved") : t("site.editor.saved")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><a href={publicUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4 me-2" />{t("site.editor.view")}</a></Button>
          {isPublished && <Button variant="outline" onClick={() => publish(false)}><EyeOff className="h-4 w-4 me-2" />{t("site.editor.unpublish")}</Button>}
          <Button onClick={() => publish(true)}><Upload className="h-4 w-4 me-2" />{isPublished ? t("site.editor.publishChanges") : t("site.editor.publish")}</Button>
        </div>
      </div>

      <Tabs defaultValue="builder">
        <TabsList>
          <TabsTrigger value="builder">{t("site.tabs.builder")}</TabsTrigger>
          <TabsTrigger value="settings">{t("site.tabs.settings")}</TabsTrigger>
          <TabsTrigger value="messages">{t("site.tabs.messages")}{unread > 0 && <Badge className="ms-2 h-5 px-1.5"><bdi>{unread}</bdi></Badge>}</TabsTrigger>
        </TabsList>

        <TabsContent value="builder" className="mt-4">
          <div className="grid gap-4 xl:grid-cols-[220px_minmax(0,1fr)_320px]">
            {/* pages */}
            <aside className="space-y-2 rounded-xl border bg-card p-3">
              <div className="flex items-center justify-between"><span className="text-sm font-semibold">{t("site.editor.pages")}</span><Button size="icon" variant="ghost" className="h-7 w-7" onClick={addPage} aria-label={t("site.editor.addPage")}><Plus className="h-4 w-4" /></Button></div>
              {pages.map((p) => (
                <button key={p.id} onClick={() => { setPageId(p.id); setSelected(null); }} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-sm ${p.id === pageId ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                  <span className="truncate">{p.title}</span>{!p.show_in_nav && <EyeOff className="h-3.5 w-3.5 opacity-70" />}
                </button>
              ))}
              {page && (
                <div className="space-y-2 border-t pt-3">
                  <Label className="text-xs">{t("site.editor.pageTitle")}</Label>
                  <Input value={page.title} onChange={(e) => updatePage({ title: e.target.value })} />
                  <Label className="text-xs">{t("site.editor.pageSlug")}</Label>
                  <Input dir="ltr" value={page.slug} onChange={(e) => { const s = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); if (SLUG_RE.test(s) && !pages.some((x) => x.slug === s && x.id !== page.id)) updatePage({ slug: s }); }} />
                  <label className="flex items-center justify-between text-xs"><span>{t("site.editor.showInMenu")}</span><Switch checked={page.show_in_nav} onCheckedChange={(v) => updatePage({ show_in_nav: v })} /></label>
                  <div className="flex gap-1">
                    <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => { const i = pages.indexOf(page); if (i > 0) { const n = [...pages]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setPages(n.map((x, k) => ({ ...x, sort: k }))); setDirty(true); } }} aria-label={t("site.editor.moveUp")}><ArrowUp className="h-4 w-4" /></Button>
                    <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => { const i = pages.indexOf(page); if (i < pages.length - 1) { const n = [...pages]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setPages(n.map((x, k) => ({ ...x, sort: k }))); setDirty(true); } }} aria-label={t("site.editor.moveDown")}><ArrowDown className="h-4 w-4" /></Button>
                    <Button size="icon" variant="outline" className="h-8 w-8 text-destructive" disabled={pages.length <= 1} onClick={() => deletePage(page)} aria-label={t("site.editor.deletePage")}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              )}
            </aside>

            {/* preview */}
            <section className="min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2"><Button size="sm" onClick={() => setLibOpen(true)}><Plus className="h-4 w-4 me-1" />{t("site.editor.addSection")}</Button>
                  <Button size="sm" variant="outline" onClick={() => { if (blocks.length && !confirm(t("site.settings.recommendedConfirm"))) return; setBlocks(RECOMMENDED_LAYOUT.map(blockOf)); setSelected(null); }}>{t("site.settings.recommended")}</Button></div>
                <div className="flex items-center gap-2">
                <div role="group" aria-label={t("site.settings.editingLang")} className="flex gap-0.5 rounded-lg border p-0.5">{settings.languages.map((l) => <Button key={l} size="sm" variant={editLang === l ? "secondary" : "ghost"} className="h-8 px-2 text-xs" onClick={() => setEditLang(l)}>{LANG_LABEL[l]}</Button>)}</div>
                <div className="flex gap-1 rounded-lg border p-0.5">
                  <Button size="icon" variant={device === "desktop" ? "secondary" : "ghost"} className="h-8 w-8" onClick={() => setDevice("desktop")} aria-label={t("site.editor.desktop")}><Monitor className="h-4 w-4" /></Button>
                  <Button size="icon" variant={device === "mobile" ? "secondary" : "ghost"} className="h-8 w-8" onClick={() => setDevice("mobile")} aria-label={t("site.editor.mobile")}><Smartphone className="h-4 w-4" /></Button>
                </div></div>
              </div>
              <div className="overflow-hidden rounded-xl border bg-muted/40 p-2">
                <div className={`mx-auto h-[72vh] overflow-y-auto rounded-lg bg-background shadow ${device === "mobile" ? "max-w-[390px]" : ""}`}>
                  {blocks.length === 0 ? <div className="grid h-full place-items-center text-muted-foreground"><Button variant="outline" onClick={() => setLibOpen(true)}><Plus className="h-4 w-4 me-1" />{t("site.editor.addSection")}</Button></div>
                    : <SiteRenderer blocks={blocks} ctx={ctx} selectedId={selected} onSelect={setSelected} lang={editLang} mainLang={settings.default_lang} />}
                </div>
              </div>
            </section>

            {/* inspector */}
            <aside className="rounded-xl border bg-card p-3">
              {block ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{t(`site.blocks.${block.type}`, block.type)}</span>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(block.id, -1)} aria-label={t("site.editor.moveUp")}><ArrowUp className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(block.id, 1)} aria-label={t("site.editor.moveDown")}><ArrowDown className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { const i = blocks.findIndex((b) => b.id === block.id); const n = [...blocks]; const c = { ...structuredClone(block), id: newId() }; n.splice(i + 1, 0, c); setBlocks(n); setSelected(c.id); }} aria-label={t("site.editor.duplicate")}><Copy className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => { setBlocks(blocks.filter((b) => b.id !== block.id)); setSelected(null); }} aria-label={t("site.editor.remove")}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                  <ScrollArea className="h-[64vh] pe-2">
                    <p className="mb-3 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{t("site.settings.editingIn", { lang: LANG_LABEL[editLang] })}</p>
                    <FieldEditor fields={BLOCK_MAP[block.type]?.fields ?? []} tenantId={tid} lang={editLang} mainLang={settings.default_lang}
                      values={{ ...BLOCK_MAP[block.type]?.defaults, ...block.props }}
                      onChange={(v) => setBlocks(blocks.map((b) => (b.id === block.id ? { ...b, props: v } : b)))} />
                    {["pricing_packages", "schedule_live"].includes(block.type) && <p className="mt-4 rounded-md bg-accent p-2 text-xs text-accent-foreground">{t("site.editor.liveHint")}</p>}
                  </ScrollArea>
                </div>
              ) : (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p className="font-semibold text-foreground">{t("site.editor.sections")}</p>
                  <p>{t("site.editor.selectHint")}</p>
                  <ul className="space-y-1">{blocks.map((b, i) => <li key={b.id}><button onClick={() => setSelected(b.id)} className="w-full rounded px-2 py-1 text-start hover:bg-muted"><bdi>{i + 1}.</bdi> {t(`site.blocks.${b.type}`, b.type)}</button></li>)}</ul>
                </div>
              )}
            </aside>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border bg-card p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 font-semibold"><Globe className="h-4 w-4 text-primary" />{t("site.settings.title")}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2"><Label className="text-xs">{t("site.settings.mainLang")}</Label>
                <div className="flex gap-1">{SITE_LANGS.map((l) => <Button key={l} size="sm" variant={settings.default_lang === l ? "default" : "outline"} onClick={() => setSettings({ ...settings, default_lang: l, languages: Array.from(new Set([l, ...settings.languages])) })}>{LANG_LABEL[l]}</Button>)}</div>
                <Label className="text-xs">{t("site.settings.languages")}</Label>
                <div className="flex flex-wrap gap-3">{SITE_LANGS.map((l) => <label key={l} className="flex items-center gap-2 text-sm"><Switch checked={settings.languages.includes(l)} disabled={l === settings.default_lang} onCheckedChange={(on) => setSettings({ ...settings, languages: on ? [...settings.languages, l] : settings.languages.filter((x) => x !== l) })} />{LANG_LABEL[l]}</label>)}</div>
                <Label className="text-xs">{t("site.settings.floating")}</Label>
                <div className="flex gap-1">{(["none", "whatsapp", "call"] as const).map((f) => <Button key={f} size="sm" variant={settings.floating === f ? "default" : "outline"} onClick={() => setSettings({ ...settings, floating: f })}>{t(`site.settings.floating_${f}`)}</Button>)}</div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">{SOCIALS.map((k) => { const v = settings.socials[k] ?? ""; const bad = !!v && !socialUrl(k, v); return (
                <div key={k} className="space-y-1"><Label className="text-xs">{t(`site.social.${k}`)}</Label>
                  <Input dir="ltr" value={v} placeholder={t(`site.settings.ph_${k}`)} className={bad ? "border-destructive" : ""} onChange={(e) => setSettings({ ...settings, socials: { ...settings.socials, [k]: e.target.value } })} />{k === "whatsapp" && bad && <p role="alert" className="text-xs text-destructive">{t("phoneValidation.invalid")}</p>}</div>); })}</div>
            </div>
            <p className="text-xs text-muted-foreground">{t("site.settings.socialHint")}</p>
            <Button onClick={saveSettings}>{t("common.save", "Save")}</Button>
          </div>
          <div className="space-y-3 rounded-xl border bg-card p-5">
            <h2 className="flex items-center gap-2 font-semibold"><AtSign className="h-4 w-4 text-primary" />{t("site.username.title")}</h2>
            <p className="text-sm text-muted-foreground">{t("site.username.help")}</p>
            <div className="flex gap-2" dir="ltr">
              <div className="relative flex-1"><span className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span><Input className="ps-7" value={uname} maxLength={30} onChange={(e) => setUname(normalizeUsername(e.target.value))} /></div>
              <Button disabled={!changed || !!uErr || avail.data === false} onClick={saveUsername}>{t("common.save", "Save")}</Button>
            </div>
            <p className="text-xs">{!changed ? <span className="text-muted-foreground">{t("site.username.current")}</span> : uErr ? <span className="text-destructive">{t(`site.username.${uErr}`)}</span> : avail.isLoading ? t("site.username.checking") : avail.data ? <span className="flex items-center gap-1 text-primary"><Check className="h-3 w-3" />{t("site.username.available")}</span> : <span className="text-destructive">{t("site.username.taken")}</span>}</p>
            <p className="text-xs text-muted-foreground">{t("site.username.branding")}</p>
          </div>
          {page && (
            <div className="space-y-3 rounded-xl border bg-card p-5">
              <h2 className="flex items-center gap-2 font-semibold"><Eye className="h-4 w-4 text-primary" />{t("site.seo.title", { page: page.title })}</h2>
              <Label className="text-xs">{t("site.seo.metaTitle")}</Label>
              <Input maxLength={60} value={page.seo_title ?? ""} onChange={(e) => updatePage({ seo_title: e.target.value })} />
              <Label className="text-xs">{t("site.seo.metaDescription")}</Label>
              <Textarea maxLength={160} rows={3} value={page.seo_description ?? ""} onChange={(e) => updatePage({ seo_description: e.target.value })} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="messages" className="mt-4">
          <div className="divide-y rounded-xl border bg-card">
            {(messages.data ?? []).length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">{t("site.messages.empty")}</p> :
              (messages.data ?? []).map((m: any) => (
                <div key={m.id} className={`flex flex-wrap items-start justify-between gap-3 p-4 ${m.read_at ? "" : "bg-accent/40"}`}>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-medium"><Mail className="h-4 w-4 text-primary" />{m.name}{m.phone && <bdi className="text-sm text-muted-foreground">{m.phone}</bdi>}{m.email && <bdi className="text-sm text-muted-foreground">{m.email}</bdi>}</div>
                    <p className="whitespace-pre-line text-sm">{m.message}</p>
                    <p className="text-xs text-muted-foreground"><bdi>{appDateTime(new Date(m.created_at), i18n.language)}</bdi></p>
                  </div>
                  <div className="flex gap-1">
                    {!m.read_at && <Button size="sm" variant="outline" onClick={async () => { await supabase.from("tenant_site_messages").update({ read_at: new Date().toISOString() }).eq("id", m.id); messages.refetch(); }}>{t("site.messages.markRead")}</Button>}
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={async () => { await supabase.from("tenant_site_messages").delete().eq("id", m.id); messages.refetch(); }} aria-label={t("site.editor.remove")}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={libOpen} onOpenChange={setLibOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>{t("site.editor.library")}</DialogTitle></DialogHeader>
          <div className="grid gap-4 md:grid-cols-[180px_1fr]">
            <div className="flex flex-wrap gap-1 md:flex-col">
              {BLOCK_CATEGORIES.map((c) => <Button key={c} size="sm" variant={libCat === c ? "default" : "ghost"} className="justify-start" onClick={() => setLibCat(c)}>{t(`site.categories.${c}`)} <bdi className="ms-auto text-xs opacity-70">{BLOCKS.filter((b) => b.category === c).length}</bdi></Button>)}
            </div>
            <ScrollArea className="h-[60vh]">
              <div className="grid gap-3 sm:grid-cols-2">
                {BLOCKS.filter((b) => b.category === libCat).map((b) => (
                  <button key={b.type} onClick={() => addBlock(b.type)} className="group overflow-hidden rounded-xl border text-start transition hover:border-primary hover:shadow-md">
                    <div className="pointer-events-none h-40 overflow-hidden bg-background">
                      <div className="origin-top-left scale-[0.4] rtl:origin-top-right" style={{ width: "250%" }}>
                        <SiteRenderer blocks={[{ id: b.type, type: b.type, props: {} }]} ctx={ctx} lang={editLang} />
                      </div>
                    </div>
                    <div className="border-t px-3 py-2 text-sm font-medium group-hover:text-primary">{t(`site.blocks.${b.type}`, b.type)}</div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
