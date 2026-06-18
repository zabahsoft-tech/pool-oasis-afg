import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Helmet } from "react-helmet-async";
import { DOCS_SECTIONS, DEFAULT_TOPIC } from "@/docs/meta";
import { getDocsContent } from "@/docs";
import { DocBlock } from "@/components/docs/DocBlock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { SUPPORTED_LANGUAGES } from "@/i18n";
import { ArrowLeft, BookOpen, Menu, Search } from "lucide-react";

export default function Docs() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const params = useParams();
  const content = useMemo(() => getDocsContent(i18n.language), [i18n.language]);

  const sectionId = params.section ?? DEFAULT_TOPIC.sectionId;
  const topicId = params.topic ?? DOCS_SECTIONS.find((s) => s.id === sectionId)?.topics[0] ?? DEFAULT_TOPIC.topicId;
  const topic = content.topics[topicId];

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");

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

  const Sidebar = (
    <nav className="space-y-4 p-4">
      {DOCS_SECTIONS.map((s) => {
        const sec = content.sections[s.id];
        return (
          <div key={s.id}>
            <div className="text-xs uppercase font-semibold text-muted-foreground mb-1">{sec?.title ?? s.id}</div>
            <ul className="space-y-0.5">
              {s.topics.map((tid) => {
                const tp = content.topics[tid];
                const active = tid === topicId && s.id === sectionId;
                return (
                  <li key={tid}>
                    <Link to={`/docs/${s.id}/${tid}`}
                      className={`block rounded px-2 py-1.5 text-sm hover:bg-accent ${active ? "bg-accent font-medium" : ""}`}>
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

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{topic ? `${topic.title} — ${t("docs.title", "Help center")}` : t("docs.title", "Help center")}</title>
        <meta name="description" content={topic?.summary ?? t("docs.metaDesc", "Documentation for Pool Oasis")} />
        <link rel="canonical" href={`${window.location.origin}/docs/${sectionId}/${topicId}`} />
      </Helmet>

      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="container mx-auto flex h-14 items-center gap-2 px-4">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden"><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side="start" className="w-72 p-0">{Sidebar}</SheetContent>
          </Sheet>
          <Link to="/docs" className="flex items-center gap-2 font-semibold">
            <BookOpen className="h-5 w-5" />
            <span>{t("docs.title", "Help center")}</span>
          </Link>
          <div className="flex-1" />
          <button
            onClick={() => setPaletteOpen(true)}
            className="hidden md:flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent w-64"
          >
            <Search className="h-4 w-4" />
            <span className="flex-1 text-start">{t("docs.searchPlaceholder", "Search docs…")}</span>
            <kbd className="text-xs">⌘K</kbd>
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
          <Button asChild variant="outline" size="sm">
            <Link to="/app"><ArrowLeft className="h-4 w-4 me-1" />{t("docs.backToApp", "Back to app")}</Link>
          </Button>
        </div>
      </header>

      <div className="container mx-auto px-4 grid md:grid-cols-[260px_1fr] gap-6">
        <aside className="hidden md:block border-e min-h-[calc(100vh-3.5rem)]">{Sidebar}</aside>

        <main className="py-8 max-w-3xl">
          {topic ? (
            <article className="space-y-4">
              <div className="text-xs text-muted-foreground">
                {content.sections[sectionId]?.title}
              </div>
              <h1 className="text-3xl font-bold tracking-tight">{topic.title}</h1>
              {topic.summary && <p className="text-lg text-muted-foreground">{topic.summary}</p>}
              <div className="space-y-3 pt-4">
                {topic.body.map((b, i) => <DocBlock key={i} block={b} />)}
              </div>
            </article>
          ) : (
            <div className="text-muted-foreground">{t("docs.notFound", "Topic not found.")}</div>
          )}
        </main>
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
