import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { DOCS_SECTIONS, DEFAULT_TOPIC } from "@/docs/meta";
import { getDocsContent } from "@/docs";
import { DocBlock, slugify } from "@/components/docs/DocBlock";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import {
  ArrowLeft, ArrowRight, BookOpen, ChevronRight, Menu, Search, Sparkles,
  Rocket, Users, ConciergeBell, ShoppingBag, ShieldCheck, Crown,
  Bell, Send, AlertTriangle, HelpCircle, List,
} from "lucide-react";

const SECTION_META: Record<string, { icon: any; accent: string }> = {
  start:         { icon: Rocket,        accent: "from-sky-500/20 to-indigo-500/10" },
  customer:      { icon: Users,         accent: "from-emerald-500/20 to-teal-500/10" },
  reception:     { icon: ConciergeBell, accent: "from-amber-500/20 to-orange-500/10" },
  shop:          { icon: ShoppingBag,   accent: "from-rose-500/20 to-pink-500/10" },
  admin:         { icon: ShieldCheck,   accent: "from-violet-500/20 to-purple-500/10" },
  super:         { icon: Crown,         accent: "from-yellow-500/20 to-amber-500/10" },
  notifications: { icon: Bell,          accent: "from-cyan-500/20 to-blue-500/10" },
  telegram:      { icon: Send,          accent: "from-sky-500/20 to-cyan-500/10" },
  errors:        { icon: AlertTriangle, accent: "from-red-500/20 to-orange-500/10" },
  faq:           { icon: HelpCircle,    accent: "from-slate-500/20 to-zinc-500/10" },
};

export default function Docs() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const params = useParams();
  const content = useMemo(() => getDocsContent(i18n.language), [i18n.language]);

  const sectionId = params.section ?? DEFAULT_TOPIC.sectionId;
  const topicId = params.topic ?? DOCS_SECTIONS.find((s) => s.id === sectionId)?.topics[0] ?? DEFAULT_TOPIC.topicId;
  const topic = content.topics[topicId];
  const section = content.sections[sectionId];
  const SectionIcon = SECTION_META[sectionId]?.icon ?? BookOpen;
  const accent = SECTION_META[sectionId]?.accent ?? "from-primary/15 to-primary/5";

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState(0);

  // Reading progress bar
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const scrolled = h.scrollTop;
      const total = h.scrollHeight - h.clientHeight;
      setProgress(total > 0 ? Math.min(100, (scrolled / total) * 100) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [topicId, sectionId]);

  // ⌘K / Ctrl+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((x) => !x);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Reset scroll on topic change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [topicId, sectionId]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all: { sectionId: string; topicId: string; title: string; section: string }[] = [];
    for (const s of DOCS_SECTIONS) {
      for (const tid of s.topics) {
        const tp = content.topics[tid];
        if (!tp) continue;
        if (!q || tp.title.toLowerCase().includes(q) || (tp.summary ?? "").toLowerCase().includes(q)) {
          all.push({ sectionId: s.id, topicId: tid, title: tp.title, section: content.sections[s.id]?.title ?? s.id });
        }
      }
    }
    return all.slice(0, 30);
  }, [query, content]);

  const goto = (s: string, tid: string) => {
    nav(`/docs/${s}/${tid}`);
    setPaletteOpen(false);
  };

  // Build prev/next from a flat sequence
  const flat = useMemo(() => {
    const list: { sectionId: string; topicId: string }[] = [];
    for (const s of DOCS_SECTIONS) for (const tid of s.topics) list.push({ sectionId: s.id, topicId: tid });
    return list;
  }, []);
  const idx = flat.findIndex((x) => x.sectionId === sectionId && x.topicId === topicId);
  const prev = idx > 0 ? flat[idx - 1] : null;
  const next = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null;

  // Build TOC from h blocks
  const toc = useMemo(() => {
    if (!topic) return [];
    return topic.body
      .map((b, i) => (b.type === "h" ? { id: slugify(b.text), text: b.text, i } : null))
      .filter(Boolean) as { id: string; text: string; i: number }[];
  }, [topic]);

  const Sidebar = (
    <nav className="space-y-6 p-4">
      {DOCS_SECTIONS.map((s) => {
        const sec = content.sections[s.id];
        const Icon = SECTION_META[s.id]?.icon ?? BookOpen;
        const isCurrentSection = s.id === sectionId;
        return (
          <div key={s.id}>
            <div className={`mb-2 flex items-center gap-2 text-xs uppercase tracking-wider font-semibold ${isCurrentSection ? "text-primary" : "text-muted-foreground"}`}>
              <Icon className="h-3.5 w-3.5" />
              {sec?.title ?? s.id}
            </div>
            <ul className="space-y-0.5 border-s border-border/60 ms-1.5 ps-3">
              {s.topics.map((tid) => {
                const tp = content.topics[tid];
                const active = tid === topicId && s.id === sectionId;
                return (
                  <li key={tid} className="relative">
                    {active && (
                      <span className="absolute -start-[13px] top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-full bg-primary" />
                    )}
                    <Link
                      to={`/docs/${s.id}/${tid}`}
                      className={`block rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                        active
                          ? "bg-primary/10 text-primary font-medium"
                          : "text-foreground/70 hover:text-foreground hover:bg-accent/60"
                      }`}
                    >
                      {tp?.title ?? tid}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  useEffect(() => {
    const titleText = topic ? `${topic.title} — ${t("docs.title", "Help center")}` : t("docs.title", "Help center");
    document.title = titleText;
  }, [topic, t]);

  return (
    <div className="min-h-screen bg-background relative">
      {/* Reading progress */}
      <div className="fixed top-0 inset-x-0 h-0.5 z-50 bg-transparent">
        <div
          className="h-full bg-gradient-to-r from-primary via-primary to-primary/60 transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-14 items-center gap-2 px-4">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 p-0">
              <div className="border-b p-4">
                <Link to="/docs" className="flex items-center gap-2 font-semibold">
                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
                    <BookOpen className="h-4 w-4 text-primary-foreground" />
                  </div>
                  {t("docs.title", "Help center")}
                </Link>
              </div>
              {Sidebar}
            </SheetContent>
          </Sheet>

          <Link to="/docs" className="flex items-center gap-2.5 font-semibold">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-sm">
              <BookOpen className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="hidden sm:inline">{t("docs.title", "Help center")}</span>
          </Link>

          <div className="flex-1" />

          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden md:flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:border-primary/40 transition w-72"
          >
            <Search className="h-4 w-4" />
            <span className="flex-1 text-start">{t("docs.searchPlaceholder", "Search docs…")}</span>
            <kbd className="rounded border bg-background px-1.5 py-0.5 text-[10px] font-mono">⌘K</kbd>
          </button>
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setPaletteOpen(true)}>
            <Search className="h-5 w-5" />
          </Button>

          <select
            value={i18n.language}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            className="rounded-md border bg-background px-2 py-1 text-sm"
          >
            {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>

          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <Link to="/app"><ArrowLeft className="h-4 w-4 me-1" />{t("docs.backToApp", "Back to app")}</Link>
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 grid lg:grid-cols-[260px_minmax(0,1fr)_220px] gap-8">
        {/* Left sidebar */}
        <aside className="hidden lg:block border-e border-border/60 min-h-[calc(100vh-3.5rem)] sticky top-14 self-start max-h-[calc(100vh-3.5rem)] overflow-y-auto">
          {Sidebar}
        </aside>

        {/* Main */}
        <main className="py-10 min-w-0">
          {topic ? (
            <article>
              {/* Hero */}
              <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br ${accent} p-6 sm:p-8 mb-8`}>
                <div className="absolute -top-12 -end-12 h-40 w-40 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
                <div className="relative">
                  {/* Breadcrumb */}
                  <nav className="flex items-center gap-1.5 text-xs text-muted-foreground mb-4">
                    <Link to="/docs" className="hover:text-foreground transition">{t("docs.title", "Help center")}</Link>
                    <ChevronRight className="h-3 w-3 rtl:rotate-180" />
                    <Link to={`/docs/${sectionId}`} className="hover:text-foreground transition">
                      {section?.title ?? sectionId}
                    </Link>
                    <ChevronRight className="h-3 w-3 rtl:rotate-180" />
                    <span className="text-foreground/70 truncate">{topic.title}</span>
                  </nav>

                  <div className="flex items-start gap-4">
                    <div className="hidden sm:flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-background/80 backdrop-blur border shadow-sm">
                      <SectionIcon className="h-6 w-6 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-background/60 backdrop-blur border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground mb-3">
                        <Sparkles className="h-3 w-3 text-primary" />
                        {section?.title ?? sectionId}
                      </div>
                      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{topic.title}</h1>
                      {topic.summary && (
                        <p className="mt-3 text-base sm:text-lg text-muted-foreground leading-relaxed">{topic.summary}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mobile TOC */}
              {toc.length > 0 && (
                <details className="xl:hidden lg:hidden mb-6 rounded-lg border bg-muted/30 p-3 text-sm">
                  <summary className="cursor-pointer font-medium flex items-center gap-2">
                    <List className="h-4 w-4" /> {t("docs.onThisPage", "On this page")}
                  </summary>
                  <ul className="mt-2 space-y-1 ps-6">
                    {toc.map((h) => (
                      <li key={h.id}>
                        <a href={`#${h.id}`} className="text-muted-foreground hover:text-primary">{h.text}</a>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {/* Body */}
              <div className="max-w-3xl">
                {topic.body.map((b, i) => <DocBlock key={i} block={b} />)}
              </div>

              {/* Prev / Next */}
              <div className="mt-14 grid sm:grid-cols-2 gap-4 max-w-3xl">
                {prev ? (
                  <Link
                    to={`/docs/${prev.sectionId}/${prev.topicId}`}
                    className="group rounded-xl border p-4 hover:border-primary/50 hover:bg-accent/40 transition"
                  >
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                      <ArrowLeft className="h-3 w-3 rtl:rotate-180" /> {t("docs.previous", "Previous")}
                    </div>
                    <div className="font-medium group-hover:text-primary transition">
                      {content.topics[prev.topicId]?.title}
                    </div>
                  </Link>
                ) : <div />}
                {next ? (
                  <Link
                    to={`/docs/${next.sectionId}/${next.topicId}`}
                    className="group rounded-xl border p-4 text-end hover:border-primary/50 hover:bg-accent/40 transition"
                  >
                    <div className="text-xs text-muted-foreground flex items-center justify-end gap-1 mb-1">
                      {t("docs.next", "Next")} <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                    </div>
                    <div className="font-medium group-hover:text-primary transition">
                      {content.topics[next.topicId]?.title}
                    </div>
                  </Link>
                ) : <div />}
              </div>
            </article>
          ) : (
            <div className="text-muted-foreground py-10">{t("docs.notFound", "Topic not found.")}</div>
          )}
        </main>

        {/* Right TOC */}
        <aside className="hidden lg:block py-10 sticky top-14 self-start max-h-[calc(100vh-3.5rem)] overflow-y-auto">
          {toc.length > 0 && (
            <div className="border-s ps-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                <List className="h-3.5 w-3.5" />
                {t("docs.onThisPage", "On this page")}
              </div>
              <ul className="space-y-2 text-sm">
                {toc.map((h) => (
                  <li key={h.id}>
                    <a
                      href={`#${h.id}`}
                      className="block text-muted-foreground hover:text-primary transition border-s-2 border-transparent hover:border-primary ps-2 -ms-[2px]"
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <CommandDialog open={paletteOpen} onOpenChange={setPaletteOpen}>
        <CommandInput
          placeholder={t("docs.searchPlaceholder", "Search docs…")}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>{t("docs.noResults", "No results")}</CommandEmpty>
          {DOCS_SECTIONS.map((s) => {
            const items = searchResults.filter((r) => r.sectionId === s.id);
            if (items.length === 0) return null;
            return (
              <CommandGroup key={s.id} heading={content.sections[s.id]?.title}>
                {items.map((r) => (
                  <CommandItem key={r.topicId} onSelect={() => goto(r.sectionId, r.topicId)}>
                    {r.title}
                  </CommandItem>
                ))}
              </CommandGroup>
            );
          })}
        </CommandList>
      </CommandDialog>
    </div>
  );
}
