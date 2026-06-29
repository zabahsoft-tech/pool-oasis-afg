import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Plus, Copy, Trash2, Save, Star, Printer, Sparkles, Send, Wand2, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useDocsStore } from "@/lib/docs/store";
import { DOC_KIND_LABELS, DOC_VARS, sampleContextFor, variableReferenceMarkdown, type DocKind } from "@/lib/docs/variables";
import { printDocument, renderTemplate } from "@/lib/docs/render";
import { useAuth } from "@/lib/auth/AuthContext";
import { supabase } from "@/integrations/supabase/client";

const KINDS: DocKind[] = [
  "pos_receipt","membership_invoice","package_invoice","refund_slip",
  "membership_card","visit_pass","cashbox_report","expense_report","monthly_pnl",
  "welcome_letter","overdue_notice","suspension_notice",
];

type Props = { mode: "tenant" | "global" };

export default function DocumentsEditor({ mode }: Props) {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const store = useDocsStore();
  const [aiOpen, setAiOpen] = useState(false);
  const [previewDir, setPreviewDir] = useState<"ltr" | "rtl">("ltr");

  useEffect(() => {
    if (mode === "tenant") {
      if (!tenant?.id) return;
      store.setScope({ mode: "tenant", tenantId: tenant.id });
    } else {
      store.setScope({ mode: "global" });
    }
  }, [mode, tenant?.id]);

  useEffect(() => {
    if (store.scope) store.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.scope?.mode, (store.scope as any)?.tenantId]);

  const active = store.templates.find((t) => t.id === store.activeId) ?? null;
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

  return (
    <div className="container max-w-[1500px] py-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            {t("documents.title", "Document templates")}
            {mode === "global" && <Badge variant="secondary">{t("documents.global", "Global library")}</Badge>}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("documents.subtitle", "Branded HTML templates for receipts, invoices, passes, reports and letters.")}
          </p>
        </div>
        <div className="flex gap-2">
          <NewTemplateDialog />
          {active && <SeedDialog />}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Templates list */}
        <Card className="col-span-12 lg:col-span-3">
          <CardContent className="p-3 space-y-1 max-h-[80vh] overflow-auto">
            {KINDS.map((k) => {
              const items = store.templates.filter((t) => t.kind === k);
              return (
                <div key={k} className="space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground px-2 pt-2">
                    {DOC_KIND_LABELS[k]}
                  </div>
                  {items.length === 0 && (
                    <button
                      className="w-full text-start px-2 py-1.5 text-xs rounded hover:bg-accent text-muted-foreground italic"
                      onClick={async () => {
                        const g = store.globals.find((g) => g.kind === k);
                        if (!g) return toast.error("No global template to seed from");
                        await store.seedFromGlobal(g.id);
                        toast.success("Seeded from global");
                      }}
                    >
                      + {t("documents.seedFromGlobal", "Seed from global")}
                    </button>
                  )}
                  {items.map((tpl) => (
                    <button
                      key={tpl.id}
                      onClick={() => store.select(tpl.id)}
                      className={`w-full text-start px-2 py-1.5 rounded text-sm hover:bg-accent flex items-center gap-2 ${store.activeId === tpl.id ? "bg-accent" : ""}`}
                    >
                      <span className="truncate flex-1">{tpl.name}</span>
                      {tpl.is_default && <Star className="h-3 w-3 text-primary fill-primary" />}
                    </button>
                  ))}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Editor */}
        <Card className="col-span-12 lg:col-span-5">
          <CardContent className="p-3 space-y-3">
            {!active ? (
              <div className="text-sm text-muted-foreground py-12 text-center">
                {t("documents.selectOne", "Select a template on the left or create a new one.")}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <Input className="max-w-xs" defaultValue={active.name} disabled />
                  <Badge variant="outline">{DOC_KIND_LABELS[active.kind]}</Badge>
                  <Badge variant="outline">{active.paper}</Badge>
                  <div className="ms-auto flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => setAiOpen(true)}>
                      <Sparkles className="h-3.5 w-3.5 me-1" /> AI
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => store.duplicate(active.id)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => store.setDefault(active.id).then(() => toast.success("Set as default"))}>
                      <Star className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!confirm("Delete this template?")) return;
                        store.remove(active.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => store.save().then(() => toast.success("Saved")).catch((e) => toast.error(e.message))}
                      disabled={!store.dirty}
                    >
                      <Save className="h-3.5 w-3.5 me-1" /> {t("common.save", "Save")}
                    </Button>
                  </div>
                </div>

                <Tabs defaultValue="html">
                  <TabsList>
                    <TabsTrigger value="html">HTML</TabsTrigger>
                    <TabsTrigger value="css">CSS</TabsTrigger>
                    <TabsTrigger value="vars">{t("documents.variables", "Variables")}</TabsTrigger>
                  </TabsList>
                  <TabsContent value="html">
                    <Textarea
                      value={store.draftHtml}
                      onChange={(e) => store.setDraft({ html: e.target.value })}
                      className="font-mono text-xs min-h-[55vh]"
                      spellCheck={false}
                    />
                  </TabsContent>
                  <TabsContent value="css">
                    <Textarea
                      value={store.draftCss}
                      onChange={(e) => store.setDraft({ css: e.target.value })}
                      className="font-mono text-xs min-h-[55vh]"
                      spellCheck={false}
                    />
                  </TabsContent>
                  <TabsContent value="vars">
                    <VariablePalette kind={active.kind} onInsert={(v) => store.setDraft({ html: store.draftHtml + `{{${v}}}` })} />
                  </TabsContent>
                </Tabs>
              </>
            )}
          </CardContent>
        </Card>

        {/* Live preview */}
        <Card className="col-span-12 lg:col-span-4">
          <CardContent className="p-3 space-y-2">
            <div className="flex items-center gap-2">
              <Label className="text-xs">{t("documents.preview", "Live preview")}</Label>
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
                <Printer className="h-3.5 w-3.5 me-1" /> {t("documents.testPrint", "Test print")}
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
  );
}

function VariablePalette({ kind, onInsert }: { kind: DocKind; onInsert: (v: string) => void }) {
  const vars = Object.entries(DOC_VARS[kind]);
  return (
    <div className="max-h-[55vh] overflow-auto rounded border divide-y text-xs">
      {vars.map(([path, def]) => (
        <button
          key={path}
          onClick={() => onInsert(path)}
          className="w-full text-start px-3 py-2 hover:bg-accent flex items-start gap-3"
        >
          <code className="font-mono text-primary">{`{{${path}}}`}</code>
          <span className="text-muted-foreground flex-1">{def.doc}</span>
          <Badge variant="outline" className="text-[10px]">{def.type}</Badge>
        </button>
      ))}
    </div>
  );
}

function NewTemplateDialog() {
  const store = useDocsStore();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<DocKind>("pos_receipt");
  const [name, setName] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Plus className="h-4 w-4 me-1"/> New</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>New template</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Kind</Label>
            <Select value={kind} onValueChange={(v: any) => setKind(v)}>
              <SelectTrigger><SelectValue/></SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => <SelectItem key={k} value={k}>{DOC_KIND_LABELS[k]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Custom POS receipt" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={async () => {
            if (!name.trim()) return;
            const id = await store.create(kind, name.trim());
            if (id) store.select(id);
            setOpen(false);
            setName("");
          }}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SeedDialog() {
  const store = useDocsStore();
  const active = store.templates.find((t) => t.id === store.activeId);
  const [open, setOpen] = useState(false);
  if (!active) return null;
  const choices = store.globals.filter((g) => g.kind === active.kind);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><RefreshCw className="h-4 w-4 me-1"/> Seed</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Seed from global</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Create a new template in this tenant copied from a global library entry.</p>
        <div className="space-y-2 max-h-72 overflow-auto">
          {choices.map((g) => (
            <button
              key={g.id}
              className="w-full text-start px-3 py-2 rounded border hover:bg-accent"
              onClick={async () => {
                const id = await store.seedFromGlobal(g.id);
                setOpen(false);
                if (id) store.select(id);
                toast.success("Seeded from global");
              }}
            >
              <div className="font-medium text-sm">{g.name}</div>
              <div className="text-xs text-muted-foreground">{g.description}</div>
            </button>
          ))}
          {choices.length === 0 && <p className="text-sm text-muted-foreground">No globals for this kind.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Msg = { role: "user" | "assistant"; content: string };

function AiPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (b: boolean) => void }) {
  const store = useDocsStore();
  const active = store.templates.find((t) => t.id === store.activeId);
  const [history, setHistory] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [reply, setReply] = useState("");
  const lastApplied = useRef<{ html?: string; css?: string }>({});

  if (!active) return null;

  async function send(prompt?: string) {
    const message = (prompt ?? input).trim();
    if (!message || streaming) return;
    setInput("");
    setStreaming(true);
    setReply("");
    const newHistory = [...history, { role: "user" as const, content: message }];
    setHistory(newHistory);
    try {
      const url = `${(import.meta as any).env.VITE_SUPABASE_URL}/functions/v1/docs-ai`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(import.meta as any).env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          kind: active!.kind,
          paper: active!.paper,
          currentHtml: store.draftHtml,
          currentCss: store.draftCss,
          variableReference: variableReferenceMarkdown(active!.kind),
          message,
          history,
        }),
      });
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        if (res.status === 402) toast.error("AI credits exhausted");
        else if (res.status === 429) toast.error("Rate limited — try again");
        else toast.error(e.error || "AI request failed");
        setStreaming(false);
        return;
      }
      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setReply(acc);
      }
      setHistory([...newHistory, { role: "assistant", content: acc }]);
      // Extract first ```html ... ``` and ```css ... ``` blocks
      const html = acc.match(/```html\s*([\s\S]*?)```/i)?.[1]?.trim();
      const css = acc.match(/```css\s*([\s\S]*?)```/i)?.[1]?.trim();
      lastApplied.current = { html, css };
    } catch (e: any) {
      toast.error(e.message || "AI error");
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
            <Sparkles className="h-4 w-4 text-primary" /> AI template assistant
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {["Make it more modern", "Translate text to Farsi", "Compact for 80mm receipt", "Add a QR placeholder"].map((q) => (
            <Button key={q} variant="outline" size="sm" onClick={() => send(q)} disabled={streaming}>
              <Wand2 className="h-3 w-3 me-1"/> {q}
            </Button>
          ))}
        </div>
        <div className="max-h-[40vh] overflow-auto space-y-3 border rounded p-3 bg-muted/30 text-sm">
          {history.map((m, i) => (
            <div key={i}>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">{m.role}</div>
              <pre className="whitespace-pre-wrap font-sans">{m.content}</pre>
            </div>
          ))}
          {streaming && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">assistant</div>
              <pre className="whitespace-pre-wrap font-sans">{reply || "Thinking…"}</pre>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask: 'Add a logo header with the brand color' …"
            className="min-h-[60px]"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
            }}
          />
          <div className="flex flex-col gap-2">
            <Button onClick={() => send()} disabled={streaming || !input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              disabled={!canApply}
              onClick={() => {
                const { html, css } = lastApplied.current;
                if (html !== undefined) store.setDraft({ html });
                if (css !== undefined) store.setDraft({ css });
                toast.success("Applied to editor (don't forget to Save)");
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
