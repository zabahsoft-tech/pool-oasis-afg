import { appDateFormatter } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollText, Search, Plus, Pencil, Trash2, RefreshCw, ChevronLeft, ChevronRight, FilterX, User, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const PAGE = 50;

function actionKind(a: string): "insert" | "update" | "delete" | "other" {
  const s = (a || "").toLowerCase();
  if (/(insert|create|add)/.test(s)) return "insert";
  if (/(update|edit|change)/.test(s)) return "update";
  if (/(delete|remove|void)/.test(s)) return "delete";
  return "other";
}
const KIND_STYLE = {
  insert: { icon: Plus, cls: "bg-primary/10 text-primary border-primary/30" },
  update: { icon: Pencil, cls: "bg-accent text-accent-foreground border-border" },
  delete: { icon: Trash2, cls: "bg-destructive/10 text-destructive border-destructive/30" },
  other: { icon: ScrollText, cls: "bg-muted text-muted-foreground border-border" },
};

export default function Audit() {
  const { t, i18n } = useTranslation();
  const [table, setTable] = useState("all");
  const [kind, setKind] = useState("all");
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const rtl = i18n.dir() === "rtl";

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["audit", table, date, page],
    queryFn: async () => {
      let q = supabase.from("audit_logs").select("id, created_at, action, module, details, user_id")
        .order("created_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
      if (table !== "all") q = q.eq("module", table);
      if (date) {
        const start = new Date(date + "T00:00:00");
        q = q.gte("created_at", start.toISOString()).lt("created_at", new Date(start.getTime() + 86400000).toISOString());
      }
      const { data, error } = await q;
      if (error) throw error;
      const rows = data ?? [];
      const ids = [...new Set(rows.map((r) => r.user_id).filter(Boolean))] as string[];
      const names: Record<string, string> = {};
      if (ids.length) {
        const { data: ps } = await supabase.from("profiles").select("id, full_name").in("id", ids);
        (ps ?? []).forEach((p: any) => (names[p.id] = p.full_name));
      }
      return { rows, names };
    },
  });

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (data?.rows ?? []).filter((r: any) =>
      (kind === "all" || actionKind(r.action) === kind) &&
      (!s || `${r.action} ${r.module} ${JSON.stringify(r.details)}`.toLowerCase().includes(s)));
  }, [data, search, kind]);

  const counts = useMemo(() => {
    const c = { insert: 0, update: 0, delete: 0 };
    (data?.rows ?? []).forEach((r: any) => { const k = actionKind(r.action); if (k in c) (c as any)[k]++; });
    return c;
  }, [data]);

  const fmt = appDateFormatter(i18n.language, { dateStyle: "medium", timeStyle: "short" });
  const filtered = table !== "all" || kind !== "all" || date || search;
  const Prev = rtl ? ChevronRight : ChevronLeft, Next = rtl ? ChevronLeft : ChevronRight;

  const stats = [
    { label: t("audit.entries"), value: data?.rows.length ?? 0, icon: ScrollText, cls: "text-foreground" },
    { label: t("audit.inserts"), value: counts.insert, icon: Plus, cls: "text-primary" },
    { label: t("audit.updates"), value: counts.update, icon: Pencil, cls: "text-accent-foreground" },
    { label: t("audit.deletes"), value: counts.delete, icon: Trash2, cls: "text-destructive" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><ScrollText className="h-5 w-5" /></div>
          <div>
            <h1 className="text-2xl font-bold">{t("audit.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("audit.subtitle")}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />{t("audit.refresh")}
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <Card key={s.label}><CardContent className="p-4 flex items-center justify-between">
            <div><p className="text-xs text-muted-foreground">{s.label}</p>
              {isLoading ? <Skeleton className="mt-1 h-7 w-10" /> : <p className="text-2xl font-bold"><bdi>{s.value}</bdi></p>}</div>
            <s.icon className={cn("h-5 w-5 opacity-70", s.cls)} />
          </CardContent></Card>
        ))}
      </div>

      <Card><CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto] items-end">
        <div className="space-y-1">
          <Label>{t("common.search")}</Label>
          <div className="relative">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="ps-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("audit.search")} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>{t("audit.table")}</Label>
          <Select value={table} onValueChange={(v) => { setTable(v); setPage(0); }}>
            <SelectTrigger className="lg:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              <SelectItem value="customers">{t("nav.customers")}</SelectItem>
              <SelectItem value="memberships">{t("nav.memberships")}</SelectItem>
              <SelectItem value="sales">{t("reports.sales")}</SelectItem>
              <SelectItem value="products">{t("nav.products")}</SelectItem>
              <SelectItem value="packages">{t("nav.packages")}</SelectItem>
              <SelectItem value="cashbox_sessions">{t("reports.shifts")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>{t("audit.action")}</Label>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger className="lg:w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              <SelectItem value="insert">{t("audit.inserts")}</SelectItem>
              <SelectItem value="update">{t("audit.updates")}</SelectItem>
              <SelectItem value="delete">{t("audit.deletes")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>{t("reports.date")}</Label>
          <Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(0); }} />
        </div>
        <Button variant="ghost" disabled={!filtered} className="gap-2"
          onClick={() => { setTable("all"); setKind("all"); setDate(""); setSearch(""); setPage(0); }}>
          <FilterX className="h-4 w-4" />{t("audit.clear")}
        </Button>
      </CardContent></Card>

      <Card><CardContent className="p-0">
        {isLoading ? (
          <div className="divide-y">{Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-4 flex gap-3"><Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-1/4" /></div></div>))}</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center">
            <ScrollText className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-3 font-medium">{t("audit.empty")}</p>
            <p className="text-sm text-muted-foreground">{t("audit.emptyHint")}</p>
          </div>
        ) : (
          <ul className="divide-y">
            {rows.map((r: any) => {
              const k = actionKind(r.action); const S = KIND_STYLE[k]; const isOpen = open === r.id;
              const rowId = (r.details as any)?.row_id?.toString().slice(0, 8);
              return (
                <li key={r.id} className="text-sm">
                  <button type="button" onClick={() => setOpen(isOpen ? null : r.id)}
                    className="w-full p-4 flex items-center gap-3 text-start hover:bg-muted/40 transition-colors">
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full border", S.cls)}><S.icon className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={S.cls}>{r.action}</Badge>
                        <span className="font-medium">{r.module}</span>
                        {rowId && <bdi className="font-mono text-xs text-muted-foreground">#{rowId}</bdi>}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <User className="h-3 w-3" />{t("audit.user")}: {r.user_id ? (data?.names[r.user_id] ?? <bdi className="font-mono">{r.user_id.slice(0, 8)}</bdi>) : t("audit.system")}
                      </div>
                    </div>
                    <span className="hidden sm:block text-xs text-muted-foreground whitespace-nowrap"><bdi>{fmt.format(new Date(r.created_at))}</bdi></span>
                    <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 ps-16">
                      <p className="sm:hidden mb-2 text-xs text-muted-foreground"><bdi>{fmt.format(new Date(r.created_at))}</bdi></p>
                      <p className="mb-1 text-xs font-medium text-muted-foreground">{t("audit.payload")}</p>
                      <pre dir="ltr" className="text-xs bg-muted/50 rounded-lg p-3 overflow-x-auto max-h-72 text-left">{JSON.stringify(r.details, null, 2)}</pre>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent></Card>

      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" className="gap-1" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
          <Prev className="h-4 w-4" />{t("common.back")}
        </Button>
        <span className="text-sm text-muted-foreground">{t("audit.page")} <bdi>{page + 1}</bdi></span>
        <Button variant="outline" size="sm" className="gap-1" disabled={(data?.rows.length ?? 0) < PAGE} onClick={() => setPage((p) => p + 1)}>
          {t("audit.next")}<Next className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
