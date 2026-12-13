import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Plus, Copy, Trash2, Save, Star, Printer, Sparkles, Send, Wand2, RefreshCw,
  Search, Lightbulb, FileText, CreditCard, BarChart3, Mail, AlertCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { useDocsStore, type DocumentTemplate } from "@/lib/docs/store";
import { DOC_VARS, sampleContextFor, variableReferenceMarkdown, type DocKind } from "@/lib/docs/variables";
import { printDocument, renderTemplate } from "@/lib/docs/render";
import { useAuth } from "@/lib/auth/AuthContext";
import TemplateGallery from "@/components/docs/TemplateGallery";
import { supabase } from "@/integrations/supabase/client";
import { documentAiRequestHistory } from "@/lib/docs/aiHistory";

const KINDS: DocKind[] = [
  "pos_receipt", "membership_invoice", "package_invoice", "refund_slip",
  "membership_card", "visit_pass",
  "cashbox_report", "expense_report", "monthly_pnl",
  "welcome_letter", "overdue_notice", "suspension_notice",
];

const CATEGORIES: { id: string; icon: typeof FileText; kinds: DocKind[] }[] = [
  { id: "sales",    icon: FileText,    kinds: ["pos_receipt", "membership_invoice", "package_invoice", "refund_slip"] },
  { id: "identity", icon: CreditCard,  kinds: ["membership_card", "visit_pass"] },
  { id: "reports",  icon: BarChart3,   kinds: ["cashbox_report", "expense_report", "monthly_pnl"] },
  { id: "letters",  icon: Mail,        kinds: ["welcome_letter", "overdue_notice", "suspension_notice"] },
];

const PAPERS: DocumentTemplate["paper"][] = ["a4", "letter", "receipt80", "receipt58", "card"];

type Props = { mode: "tenant" | "global" };

export default function DocumentsEditor({ mode }: Props) {
  const { t, i18n } = useTranslation();
  const { tenant } = useAuth();
  const store = useDocsStore();
  const [aiOpen, setAiOpen] = useState(false);
  const isRtl = i18n.dir() === "rtl";
  const [previewDir, setPreviewDir] = useState<"ltr" | "rtl">(isRtl ? "rtl" : "ltr");
  const [search, setSearch] = useState("");
  const htmlRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (mode === "tenant") {
      if (!tenant?.id) return;
      store.setScope({ mode: "tenant", tenantId: tenant.id });
    } else {
      store.setScope({ mode: "global" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, tenant?.id]);

  useEffect(() => {
    if (store.scope) store.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.scope?.mode, (store.scope as any)?.tenantId]);

  const active = store.templates.find((tpl) => tpl.id === store.activeId) ?? null;
  const kind = (active?.kind ?? "pos_receipt") as DocKind;

  const previewHtml = useMemo(() => {
    const data = {
      ...sampleContextFor(kind),
      tenant: {
        name: tenant?.name ?? "Your Brand",
        logo_url: tenant?.logo_url ?? "https://placehold.co/120x40?text=Logo",
        brand_color: tenant?.brand_color ?? "#0ea5e9",
        city: tenant?.city ?? "",
        address: tenant?.address ?? "",
        support_phone: tenant?.phone ?? "",
        support_email: tenant?.email ?? "",
      },
      now: new Date(),
    };
    try {
      return renderTemplate(store.draftHtml, data);
    } catch (e: any) {
      return `<pre style="color:#b91c1c">${String(e.message)}</pre>`;
    }
  }, [store.draftHtml, kind, tenant]);

  const previewSrcDoc = useMemo(
    () =>
      `<!doctype html><html dir="${previewDir}"><head><meta charset="utf-8"><style>${store.draftCss}</style></head><body>${previewHtml}</body></html>`,
    [previewHtml, store.draftCss, previewDir],
  );

  const insertAtCursor = (snippet: string) => {
    const ta = htmlRef.current;
    if (!ta) {
      store.setDraft({ html: store.draftHtml + snippet });
      return;
    }
    const start = ta.selectionStart ?? store.draftHtml.length;
    const end = ta.selectionEnd ?? start;
    const next = store.draftHtml.slice(0, start) + snippet + store.draftHtml.slice(end);
    store.setDraft({ html: next });
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + snippet.length;
      ta.setSelectionRange(pos, pos);
    });
  };

  const filtered = (k: DocKind) =>
    store.templates
      .filter((tpl) => tpl.kind === k)
      .filter((tpl) => !search.trim() || tpl.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <TooltipProvider>
    <div className="w-full max-w-[1800px] mx-auto py-2 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            {t("documents.title")}
            {mode === "global" && <Badge variant="secondary">{t("documents.global")}</Badge>}
          </h1>
          <p className="text-sm text-muted-foreground">{t("documents.subtitle")}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <TemplateGallery />
          <NewTemplateDialog />
          {active && mode === "tenant" && <SeedDialog />}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Templates list */}
        <Card className="col-span-12 lg:col-span-3">
          <CardContent className="p-3 space-y-2 max-h-[82vh] overflow-auto">
            <div className="relative">
              <Search className="h-3.5 w-3.5 absolute top-2.5 start-2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("documents.searchPlaceholder")}
                className="h-8 ps-7 text-xs"
              />
            </div>
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const visibleKinds = cat.kinds.filter(
                (k) => filtered(k).length > 0 || !search.trim(),
              );
              if (visibleKinds.length === 0) return null;
              return (
                <div key={cat.id} className="space-y-1 pt-2">
                  <div className="flex items-center gap-1.5 px-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                    <Icon className="h-3 w-3" /> {t(`documents.categories.${cat.id}`)}
                  </div>
                  {cat.kinds.map((k) => {
                    const items = filtered(k);
                    return (
                      <div key={k} className="space-y-0.5">
                        <div className="text-[10px] text-muted-foreground/80 px-2 pt-1">
                          {t(`documents.kinds.${k}`)}
                        </div>
                        {items.length === 0 && !search.trim() && (
                          <button
                            className="w-full text-start px-2 py-1.5 text-xs rounded hover:bg-accent text-muted-foreground italic"
                            onClick={async () => {
                              const g = store.globals.find((gg) => gg.kind === k);
                              if (!g) return toast.error(t("documents.noGlobals"));
                              await store.seedFromGlobal(g.id);
                              toast.success(t("documents.seeded"));
                            }}
                          >
                            + {t("documents.seedFromGlobal")}
                          </button>
                        )}
                        {items.map((tpl) => (
                          <button
                            key={tpl.id}
                            onClick={() => store.select(tpl.id)}
                            className={`w-full text-start px-2 py-1.5 rounded text-sm hover:bg-accent flex items-center gap-2 ${
                              store.activeId === tpl.id ? "bg-accent" : ""
                            }`}
                          >
                            <span className="truncate flex-1">{tpl.name}</span>
                            {tpl.is_default && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Star className="h-3 w-3 text-primary fill-primary shrink-0" />
                                </TooltipTrigger>
                                <TooltipContent>{t("documents.default")}</TooltipContent>
                              </Tooltip>
                            )}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Editor */}
        <Card className="col-span-12 lg:col-span-5">
          <CardContent className="p-3 space-y-3">
            {!active ? (
              <div className="py-12 text-center space-y-3">
                <FileText className="h-10 w-10 mx-auto text-muted-foreground/40" />
                <div className="text-sm text-muted-foreground">{t("documents.selectOne")}</div>
                <div className="text-xs text-muted-foreground/80 max-w-sm mx-auto">
                  {t("documents.emptyHelp")}
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <Input
                    className="max-w-xs"
                    defaultValue={active.name}
                    key={active.id}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== active.name) {
                        store.rename(active.id, v).then(() => toast.success(t("documents.renamed")));
                      }
                    }}
                  />
                  <Badge variant="outline">{t(`documents.kinds.${active.kind}`)}</Badge>
                  <Select
                    value={active.paper}
                    onValueChange={(v: any) =>
                      store.setPaper(active.id, v).then(() => toast.success(t("documents.paperChanged")))
                    }
                  >
                    <SelectTrigger className="h-7 w-[140px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAPERS.map((p) => (
                        <SelectItem key={p} value={p}>{t(`documents.papers.${p}`)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {store.dirty && (
                    <Badge variant="outline" className="text-amber-600 border-amber-500/40">
                      <AlertCircle className="h-3 w-3 me-1" /> {t("documents.unsaved")}
                    </Badge>
                  )}
                  <div className="ms-auto flex gap-1">
                    <IconBtn label={t("documents.ai.title")} onClick={() => setAiOpen(true)} icon={Sparkles} />
                    <IconBtn label={t("documents.duplicate")} onClick={() => store.duplicate(active.id)} icon={Copy} />
                    <IconBtn
                      label={t("documents.setDefault")}
                      onClick={() => store.setDefault(active.id).then(() => toast.success(t("documents.defaultSet")))}
                      icon={Star}
                    />
                    <IconBtn
                      label={t("documents.delete")}
                      onClick={() => {
                        if (!confirm(t("documents.deleteConfirm"))) return;
                        store.remove(active.id);
                      }}
                      icon={Trash2}
                    />
                    <Button
                      size="sm"
                      onClick={() => store.save().then(() => toast.success(t("documents.saved"))).catch((e) => toast.error(e.message))}
                      disabled={!store.dirty}
                    >
                      <Save className="h-3.5 w-3.5 me-1" /> {t("documents.save")}
                    </Button>
                  </div>
                </div>

                <Tabs defaultValue="html">
                  <TabsList>
                    <TabsTrigger value="html">HTML</TabsTrigger>
                    <TabsTrigger value="css">CSS</TabsTrigger>
                    <TabsTrigger value="vars">{t("documents.variables")}</TabsTrigger>
                    <TabsTrigger value="tips">
                      <Lightbulb className="h-3.5 w-3.5 me-1" /> {t("documents.tips.title")}
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="html">
                    <Textarea
                      ref={htmlRef}
                      value={store.draftHtml}
                      onChange={(e) => store.setDraft({ html: e.target.value })}
                      className="font-mono text-xs min-h-[55vh]"
                      spellCheck={false}
                      dir="ltr"
                    />
                  </TabsContent>
                  <TabsContent value="css">
                    <Textarea
                      value={store.draftCss}
                      onChange={(e) => store.setDraft({ css: e.target.value })}
                      className="font-mono text-xs min-h-[55vh]"
                      spellCheck={false}
                      dir="ltr"
                    />
                  </TabsContent>
                  <TabsContent value="vars">
                    <p className="text-xs text-muted-foreground mb-2">{t("documents.insertHint")}</p>
                    <VariablePalette
                      kind={active.kind}
                      onInsert={(v) => insertAtCursor(`{{${v}}}`)}
                    />
                  </TabsContent>
                  <TabsContent value="tips">
                    <ul className="text-xs space-y-2 list-disc ps-5 text-muted-foreground">
                      {(t("documents.tips.items", { returnObjects: true }) as string[]).map((tip, i) => (
                        <li key={i}>
                          <code className="font-mono text-foreground/90">{tip}</code>
                        </li>
                      ))}
                    </ul>
                  </TabsContent>
                </Tabs>
              </>
            )}
          </CardContent>
        </Card>

        {/* Live preview */}
        <Card className="col-span-12 lg:col-span-4">
          <CardContent className="p-3 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Label className="text-xs">{t("documents.preview")}</Label>
              <Select value={previewDir} onValueChange={(v: any) => setPreviewDir(v)}>
                <SelectTrigger className="h-7 w-20"><SelectValue/></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ltr">LTR</SelectItem>
                  <SelectItem value="rtl">RTL</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                className="ms-auto"
                disabled={!active}
                onClick={() => {
                  if (!active) return;
                  printDocument({
                    html: store.draftHtml,
                    css: store.draftCss,
                    paper: active.paper,
                    data: {
                      ...sampleContextFor(active.kind),
                      tenant: {
                        name: tenant?.name ?? "Your Brand",
                        logo_url: tenant?.logo_url,
                        brand_color: tenant?.brand_color,
                        city: tenant?.city,
                        support_phone: tenant?.phone,
                      },
                      now: new Date(),
                    },
                    dir: previewDir,
                  });
                }}
              >
                <Printer className="h-3.5 w-3.5 me-1" /> {t("documents.testPrint")}
              </Button>
            </div>
            <iframe
              title="preview"
              sandbox=""
              srcDoc={previewSrcDoc}
              className="w-full h-[70vh] rounded border bg-white"
            />
          </CardContent>
        </Card>
      </div>

      {active && <AiPanel open={aiOpen} onOpenChange={setAiOpen} />}
    </div>
    </TooltipProvider>
  );
}

function IconBtn({ label, onClick, icon: Icon }: { label: string; onClick: () => void; icon: typeof Star }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button size="sm" variant="outline" onClick={onClick} aria-label={label}>
          <Icon className="h-3.5 w-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function VariablePalette({ kind, onInsert }: { kind: DocKind; onInsert: (v: string) => void }) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const vars = Object.entries(DOC_VARS[kind]).filter(
    ([path, def]) => !q.trim() || path.toLowerCase().includes(q.toLowerCase()) || def.doc.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="space-y-2">
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("documents.filterVariables")}
        className="h-7 text-xs"
      />
      <div className="max-h-[48vh] overflow-auto rounded border divide-y text-xs">
        {vars.map(([path, def]) => (
          <button
            key={path}
            onClick={() => onInsert(path)}
            className="w-full text-start px-3 py-2 hover:bg-accent flex items-start gap-3"
          >
            <code className="font-mono text-primary" dir="ltr">{`{{${path}}}`}</code>
            <span className="text-muted-foreground flex-1">{def.doc}</span>
            <Badge variant="outline" className="text-[10px]">{def.type}</Badge>
          </button>
        ))}
      </div>
    </div>
  );
}

function NewTemplateDialog() {
  const { t } = useTranslation();
  const store = useDocsStore();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<DocKind>("pos_receipt");
  const [name, setName] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Plus className="h-4 w-4 me-1"/> {t("documents.new")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("documents.newTitle")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>{t("documents.kind")}</Label>
            <Select value={kind} onValueChange={(v: any) => setKind(v)}>
              <SelectTrigger><SelectValue/></SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => <SelectItem key={k} value={k}>{t(`documents.kinds.${k}`)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("documents.name")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("documents.namePlaceholder")} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("documents.cancel")}</Button>
          <Button onClick={async () => {
            if (!name.trim()) return;
            const id = await store.create(kind, name.trim());
            if (id) store.select(id);
            setOpen(false);
            setName("");
          }}>{t("documents.create")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SeedDialog() {
  const { t } = useTranslation();
  const store = useDocsStore();
  const active = store.templates.find((tpl) => tpl.id === store.activeId);
  const [open, setOpen] = useState(false);
  if (!active) return null;
  const choices = store.globals.filter((g) => g.kind === active.kind);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><RefreshCw className="h-4 w-4 me-1"/> {t("documents.seed")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("documents.seedTitle")}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">{t("documents.seedHint")}</p>
        <div className="space-y-2 max-h-72 overflow-auto">
          {choices.map((g) => (
            <button
              key={g.id}
              className="w-full text-start px-3 py-2 rounded border hover:bg-accent"
              onClick={async () => {
                const id = await store.seedFromGlobal(g.id);
                setOpen(false);
                if (id) store.select(id);
                toast.success(t("documents.seeded"));
              }}
            >
              <div className="font-medium text-sm">{g.name}</div>
              <div className="text-xs text-muted-foreground">{g.description}</div>
            </button>
          ))}
          {choices.length === 0 && <p className="text-sm text-muted-foreground">{t("documents.noGlobals")}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Msg = { role: "user" | "assistant"; content: string };

function AiPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (b: boolean) => void }) {
  const { t } = useTranslation();
  const store = useDocsStore();
  const active = store.templates.find((tpl) => tpl.id === store.activeId);
  const [history, setHistory] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [reply, setReply] = useState("");
  const lastApplied = useRef<{ html?: string; css?: string }>({});

  if (!active) return null;

  const quickPrompts: { id: string; text: string }[] = [
    { id: "modern",      text: t("documents.ai.quick.modern") },
    { id: "addLogo",     text: t("documents.ai.quick.addLogo") },
    { id: "translateFa", text: t("documents.ai.quick.translateFa") },
    { id: "translatePs", text: t("documents.ai.quick.translatePs") },
    { id: "compact80",   text: t("documents.ai.quick.compact80") },
    { id: "addQr",       text: t("documents.ai.quick.addQr") },
  ];

  async function send(prompt?: string) {
    if (!active) return;
    const message = (prompt ?? input).trim();
    if (!message || streaming) return;
    setInput("");
    setStreaming(true);
    setReply("");
    const newHistory = [...history, { role: "user" as const, content: message }];
    setHistory(newHistory);
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        toast.error(t("feedback.errors.authentication_required"));
        return;
      }
      const url = `${(import.meta as any).env.VITE_SUPABASE_URL}/functions/v1/docs-ai`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          kind: active.kind,
          paper: active.paper,
          currentHtml: store.draftHtml,
          currentCss: store.draftCss,
          variableReference: variableReferenceMarkdown(active.kind),
          message,
          history: documentAiRequestHistory(history),
        }),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        if (res.status === 402) toast.error(t("documents.ai.creditsOut"));
        else if (res.status === 429) toast.error(t("documents.ai.rateLimited"));
        else if (res.status === 401) toast.error(t("feedback.errors.authentication_required"));
        else if (res.status === 403) toast.error(t("feedback.errors.not_authorized"));
        else toast.error(t("documents.ai.error"));
        setStreaming(false);
        return;
      }
      if (!res.body) throw new Error("empty_stream");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setReply(acc);
      }
      setHistory([...newHistory, { role: "assistant", content: acc }]);
      const html = acc.match(/```html\s*([\s\S]*?)```/i)?.[1]?.trim();
      const css = acc.match(/```css\s*([\s\S]*?)```/i)?.[1]?.trim();
      lastApplied.current = { html, css };
    } catch {
      toast.error(t("documents.ai.error"));
    } finally {
      setStreaming(false);
    }
  }

  const canApply = !!(lastApplied.current.html || lastApplied.current.css);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" /> {t("documents.ai.title")}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {quickPrompts.map((q) => (
            <Button key={q.id} variant="outline" size="sm" onClick={() => send(q.text)} disabled={streaming}>
              <Wand2 className="h-3 w-3 me-1"/> {q.text}
            </Button>
          ))}
        </div>
        <div className="max-h-[40vh] overflow-auto space-y-3 border rounded p-3 bg-muted/30 text-sm">
          {history.map((m, i) => (
            <div key={i}>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">{t(`documents.ai.roles.${m.role}`)}</div>
              <pre className="whitespace-pre-wrap font-sans">{m.content}</pre>
            </div>
          ))}
          {streaming && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">{t("documents.ai.roles.assistant")}</div>
              <pre className="whitespace-pre-wrap font-sans">{reply || t("documents.ai.thinking")}</pre>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("documents.ai.placeholder")}
            className="min-h-[60px]"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
            }}
          />
          <div className="flex flex-col gap-2">
            <Button onClick={() => send()} disabled={streaming || !input.trim()} aria-label={t("documents.ai.send")}>
              <Send className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              disabled={!canApply}
              onClick={() => {
                const { html, css } = lastApplied.current;
                if (html !== undefined) store.setDraft({ html });
                if (css !== undefined) store.setDraft({ css });
                toast.success(t("documents.applied"));
              }}
            >
              {t("documents.ai.apply")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
