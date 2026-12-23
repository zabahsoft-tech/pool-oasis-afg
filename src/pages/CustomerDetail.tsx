import { appDate, appDateTime , calendarFor } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ArrowLeft, Plus, Pencil, Printer, Activity, Wallet, Clock, CalendarDays, Ticket, TrendingUp, LogIn, Star, Archive, RotateCcw, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { localizedError } from "@/lib/feedback";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area } from "recharts";
import { MembershipBadge } from "@/components/MembershipBadge";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";
import { StatsSkeleton, ListSkeleton } from "@/components/skeletons/Skeletons";
import { ShiftSalesCard } from "@/components/pos/ShiftSalesCard";
import { CustomerArchiveDialog } from "@/components/customers/CustomerArchiveDialog";
import { CustomerDeleteDialog } from "@/components/customers/CustomerDeleteDialog";
import { CustomerRelatedRecords } from "@/components/customers/CustomerRelatedRecords";
import { useAuth } from "@/lib/auth/AuthContext";
import { safePrintColor } from "@/lib/security/printColor";

const money = (n: number) => `${Math.round(n).toLocaleString()} ؋`;
const fmtD = (s?: string | null) => (s ? appDate(new Date(s)) : "—");
const fmtDT = (s?: string | null) => (s ? appDateTime(new Date(s)) : "—");
const esc = (s: any) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] ?? c));

export default function CustomerDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [approving, setApproving] = useState(false);
  const nav = useNavigate();
  const { tenant, roles, canViewAccounting, canManageAccounting } = useAuth();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["customer-full", id, canViewAccounting],
    enabled: !!id,
    queryFn: async () => {
      const [c, v, m, s, r] = await Promise.all([
        supabase.from("customers").select("*").eq("id", id ?? "").maybeSingle(),
        (supabase.from("visits") as any).select("id, entry_time, exit_time, duration_minutes, payment_due, pool_keys(key_code), lockers(code)")
          .eq("customer_id", id ?? "").order("entry_time", { ascending: false }).limit(1000),
        (supabase.from("memberships") as any).select("id, starts_at, expires_at, entries_total, entries_used, price_paid, status, created_at, packages(name, color)")
          .eq("customer_id", id ?? "").order("created_at", { ascending: false }),
        (supabase.from("sales") as any).select("id, created_at, total, discount, payment_method, status, customers(full_name), cashbox_sessions(status), visit_charges(id), locker_rentals(id), sale_items(id, membership_id, kind, qty, unit_price, line_total, products(name), packages(name), memberships(entries_used))")
          .eq("customer_id", id ?? "").order("created_at", { ascending: false }).limit(1000),
        (supabase.from("reservations") as any).select("id, status, source, created_at, session_slots(name, starts_at, ends_at)")
          .eq("customer_id", id ?? "").order("created_at", { ascending: false }).limit(500),
      ]);
      if (c.error) throw c.error;
      if (v.error) throw v.error;
      if (r.error) throw r.error;
      if (canViewAccounting && m.error) throw m.error;
      if (canViewAccounting && s.error) throw s.error;
      return { customer: c.data as any, visits: (v.data ?? []) as any[], memberships: (m.data ?? []) as any[], sales: (s.data ?? []) as any[], reservations: (r.data ?? []) as any[] };
    },
  });

  const inRange = (d: string) => (!from || d >= from) && (!to || d.slice(0, 10) <= to);
  const visits = useMemo(() => (data?.visits ?? []).filter((v) => inRange(v.entry_time)), [data, from, to]);
  const allSales = useMemo(() => (data?.sales ?? []).filter((s) => inRange(s.created_at)), [data, from, to]);
  const sales = useMemo(() => allSales.filter((s) => s.status === "completed"), [allSales]);
  const memberships = data?.memberships ?? [];

  const stats = useMemo(() => {
    const now = new Date();
    const monthKey = now.toISOString().slice(0, 7);
    const spent = sales.reduce((a, s) => a + (s.total ?? 0), 0);
    const durs = visits.map((v) => v.duration_minutes).filter((x) => typeof x === "number");
    const active = memberships.find((m) => m.status === "active");
    const dow = new Array(7).fill(0);
    const hours = new Array(24).fill(0);
    visits.forEach((v) => { const d = new Date(v.entry_time); dow[d.getDay()]++; hours[d.getHours()]++; });
    const months: { key: string; label: string; visits: number; spent: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({ key, label: appDate(d, i18n.language, { month: "short" }), visits: 0, spent: 0 });
    }
    const idx = Object.fromEntries(months.map((m, i) => [m.key, i]));
    visits.forEach((v) => { const i = idx[v.entry_time.slice(0, 7)]; if (i != null) months[i].visits++; });
    sales.forEach((s) => { const i = idx[s.created_at.slice(0, 7)]; if (i != null) months[i].spent += s.total ?? 0; });
    const topProducts: Record<string, number> = {};
    sales.forEach((s) => s.sale_items?.forEach((it: any) => {
      const n = it.products?.name ?? it.packages?.name ?? it.kind; topProducts[n] = (topProducts[n] ?? 0) + it.qty;
    }));
    return {
      totalVisits: visits.length,
      monthVisits: visits.filter((v) => v.entry_time.startsWith(monthKey)).length,
      spent, avgSpend: visits.length ? spent / visits.length : 0,
      lastVisit: visits[0]?.entry_time ?? null,
      avgStay: durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0,
      active, dow, hours, months,
      top: Object.entries(topProducts).sort((a, b) => b[1] - a[1]).slice(0, 5),
      bestDay: dow.indexOf(Math.max(...dow)),
      bestHour: hours.indexOf(Math.max(...hours)),
      membershipSpend: memberships.filter((m) => m.status !== "cancelled").reduce((a, m) => a + (m.price_paid ?? 0), 0),
      attended: (data?.reservations ?? []).filter((r) => r.status === "checked_in").length,
    };
  }, [visits, sales, memberships, data, i18n.language, calendarFor(i18n.language)]);

  if (isError) return <Alert variant="destructive"><AlertTitle>{t("customers.loadError")}</AlertTitle><AlertDescription><Button variant="outline" onClick={() => refetch()}>{t("errors.tryAgain")}</Button></AlertDescription></Alert>;
  if (isLoading || !data) {
    return <div dir={i18n.dir()} className="min-w-0 space-y-6"><StatsSkeleton /><ListSkeleton rows={6} /></div>;
  }
  if (!data.customer) return <div className="text-muted-foreground p-8 text-center">404</div>;
  const c = data.customer;
  const canManageCustomers = roles.includes("tenant_admin") || roles.includes("super_admin");
  const canApproveCustomers = canManageCustomers || roles.includes("receptionist");
  const approveSignup = async () => {
    setApproving(true);
    const { data: saved, error } = await (supabase.from("customers") as any).update({ status: "active", signup_pending: false }).eq("id", id).select("id");
    setApproving(false);
    if (error || !saved?.length) { toast.error(localizedError(error ?? "not_authorized")); return; }
    toast.success(t("customers.approvedToast"));
    qc.invalidateQueries({ queryKey: ["customer-full", id] });
    qc.invalidateQueries({ queryKey: ["customers"] });
  };
  const dayName = (i: number) => appDate(new Date(2024, 0, 7 + i), i18n.language, { weekday: "short" });
  const maxHour = Math.max(1, ...stats.hours);

  const printReport = () => {
    if (!canViewAccounting) return;
    const dir = i18n.dir();
    const rows = (arr: any[], cols: ((x: any) => any)[]) => arr.map((x) => `<tr>${cols.map((f) => `<td>${esc(f(x))}</td>`).join("")}</tr>`).join("");
    const html = `<!doctype html><html dir="${dir}"><head><meta charset="utf-8"><title>${esc(c.full_name)} – ${esc(t("customers.cx.report"))}</title>
<style>body{font-family:system-ui,sans-serif;color:#111;margin:24px}h1{margin:0}h2{font-size:15px;margin:22px 0 6px;border-bottom:2px solid ${safePrintColor(tenant?.brand_color, "#0ea5e9")};padding-bottom:4px}
.muted{color:#666;font-size:12px}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}.k{border:1px solid #ddd;border-radius:8px;padding:8px}.k b{display:block;font-size:16px}
table{width:100%;border-collapse:collapse;font-size:12px}td,th{border-bottom:1px solid #eee;padding:4px;text-align:start}</style></head><body>
<div class="muted">${esc(tenant?.name ?? "")}</div><h1>${esc(c.full_name)}</h1>
<div class="muted">${esc(c.member_code)} · ${esc(c.phone ?? "")} · ${esc(t("customers.cx.period"))}: ${esc(from ? appDate(from) : "…")} → ${esc(to ? appDate(to) : "…")}</div>
<div class="kpis"><div class="k">${esc(t("customers.cx.totalVisits"))}<b>${stats.totalVisits}</b></div><div class="k">${esc(t("customers.cx.totalSpent"))}<b>${money(stats.spent)}</b></div>
<div class="k">${esc(t("customers.cx.avgStay"))}<b>${stats.avgStay} min</b></div><div class="k">${esc(t("customers.cx.lastVisit"))}<b>${fmtD(stats.lastVisit)}</b></div></div>
<h2>${esc(t("memberships.history"))}</h2><table>${rows(memberships, [(m) => m.packages?.name, (m) => fmtD(m.starts_at), (m) => fmtD(m.expires_at), (m) => m.entries_total != null ? `${m.entries_used}/${m.entries_total}` : "∞", (m) => money(m.price_paid), (m) => m.status])}</table>
<h2>${esc(t("customers.cx.purchases"))}</h2><table>${rows(allSales, [(s) => fmtDT(s.created_at), (s) => s.sale_items?.map((i: any) => `${i.products?.name ?? i.packages?.name ?? (i.kind === "locker" ? t("lockers.title") : i.kind)} ×${i.qty}`).join(", "), (s) => s.payment_method, (s) => money(s.total), (s) => s.status === "voided" ? t("pos.voided") : t("pos.correction.completed")])}</table>
<h2>${esc(t("visits.title"))}</h2><table>${rows(visits.slice(0, 200), [(v) => fmtDT(v.entry_time), (v) => fmtDT(v.exit_time), (v) => v.duration_minutes != null ? `${v.duration_minutes} min` : "", (v) => v.pool_keys?.key_code])}</table>
<p class="muted">${appDateTime(new Date())}</p><script>window.onload=()=>window.print()</script></body></html>`;
    const w = window.open("", "_blank"); if (!w) return; w.document.write(html); w.document.close();
  };

  const kpis = [
    { icon: Activity, label: t("customers.cx.totalVisits"), value: stats.totalVisits },
    { icon: CalendarDays, label: t("customers.cx.monthVisits"), value: stats.monthVisits },
    { icon: Wallet, label: t("customers.cx.totalSpent"), value: money(stats.spent), finance: true },
    { icon: TrendingUp, label: t("customers.cx.avgSpend"), value: money(stats.avgSpend), finance: true },
    { icon: LogIn, label: t("customers.cx.lastVisit"), value: fmtD(stats.lastVisit) },
    { icon: Clock, label: t("customers.cx.avgStay"), value: `${stats.avgStay} ${t("customers.cx.min")}` },
    { icon: Star, label: t("customers.cx.memberSince"), value: fmtD(c.created_at) },
    { icon: Ticket, label: t("customers.cx.activePlan"), value: stats.active
        ? (stats.active.entries_total != null ? `${stats.active.entries_total - stats.active.entries_used} ${t("customers.cx.left")}` : fmtD(stats.active.expires_at))
        : "—" },
  ];

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/app/customers"><ArrowLeft className="h-4 w-4 me-1 rtl:rotate-180" /> {t("common.back")}</Link>
      </Button>

      <Card className="overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-primary/30 via-primary/10 to-transparent" />
        <CardContent className="-mt-10 flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 items-end gap-4">
            <div className="h-20 w-20 shrink-0 rounded-2xl border-4 border-background bg-muted grid place-items-center text-2xl font-bold overflow-hidden">
              {c.photo_url ? <img src={c.photo_url} alt="" className="h-full w-full object-cover" /> : c.full_name?.[0]}
            </div>
            <div className="min-w-0 pb-1">
              <h1 className="break-words text-2xl font-bold">{c.full_name}</h1>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="font-mono" dir="ltr">{c.member_code}</span>
                {c.phone && <span dir="ltr">· {c.phone}</span>}
                <Badge variant={c.archived_at ? "outline" : c.status === "active" ? "default" : "secondary"}>{c.archived_at ? t("customers.archived") : c.status === "active" ? t("customers.active") : c.signup_pending ? t("customers.pendingApproval") : t("customers.inactive")}</Badge>
                <MembershipBadge customerId={c.id} size="md" />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!c.archived_at && c.signup_pending && c.status !== "active" && canApproveCustomers && <Button size="sm" title={t("customers.pendingHint")} disabled={approving} onClick={approveSignup}><UserCheck className="h-4 w-4 me-2" />{t("customers.approve")}</Button>}
            {!c.archived_at && <SellMembershipDialog customerId={c.id} trigger={<Button size="sm"><Plus className="h-4 w-4 me-2" />{t("memberships.sell")}</Button>} />}
            {!c.archived_at && <Button size="sm" variant="outline" asChild><Link to="/app/visits"><LogIn className="h-4 w-4 me-2" />{t("visits.checkIn")}</Link></Button>}
            <Button size="sm" variant="outline" asChild><Link to={`/app/customers/${c.id}/edit`}><Pencil className="h-4 w-4 me-2" />{t("customers.cx.edit")}</Link></Button>
            {canManageCustomers && <Button size="sm" variant="outline" onClick={() => setArchiveOpen(true)}>{c.archived_at ? <RotateCcw className="h-4 w-4 me-2" /> : <Archive className="h-4 w-4 me-2" />}{c.archived_at ? t("customers.archive.restore") : t("customers.archive.action")}</Button>}
            {canManageCustomers && <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4 me-2" />{t("customers.delete.action")}</Button>}
          </div>
        </CardContent>
      </Card>

      {c.archived_at && (
        <Alert><Archive className="h-4 w-4" /><AlertTitle>{t("customers.archived")}</AlertTitle><AlertDescription>{t("customers.archive.archivedNotice")} {c.archive_reason && <bdi>{c.archive_reason}</bdi>}</AlertDescription></Alert>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div className="space-y-1"><div className="text-xs text-muted-foreground">{t("visits.from")}</div><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><div className="text-xs text-muted-foreground">{t("visits.to")}</div><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          {(from || to) && <Button variant="ghost" onClick={() => { setFrom(""); setTo(""); }}>{t("customers.cx.allTime")}</Button>}
          {canViewAccounting && <Button className="ms-auto" variant="secondary" onClick={printReport}><Printer className="h-4 w-4 me-2" />{t("customers.cx.printReport")}</Button>}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.filter((k) => !k.finance || canViewAccounting).map((k) => (
          <Card key={k.label}><CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><k.icon className="h-4 w-4 text-primary" />{k.label}</div>
            <div className="mt-1 break-words text-xl font-bold"><bdi>{k.value}</bdi></div>
          </CardContent></Card>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full justify-start overflow-x-auto h-auto min-h-9">
          <TabsTrigger value="overview">{t("customers.cx.overview")}</TabsTrigger>
          <TabsTrigger value="visits">{t("visits.title")} ({visits.length})</TabsTrigger>
          <TabsTrigger value="memberships">{t("memberships.history")} ({memberships.length})</TabsTrigger>
          {canViewAccounting && <TabsTrigger value="purchases">{t("customers.cx.purchases")} ({allSales.length})</TabsTrigger>}
          <TabsTrigger value="reservations">{t("customers.cx.reservations")} ({data.reservations.length})</TabsTrigger>
          <TabsTrigger value="profile">{t("customers.cx.profile")}</TabsTrigger>
          {canManageCustomers && <TabsTrigger value="related">{t("customers.related.title")}</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-base">{t("customers.cx.visitsPerMonth")}</CardTitle></CardHeader>
            <CardContent dir="ltr" className="h-64"><ResponsiveContainer><BarChart data={stats.months}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" /><XAxis dataKey="label" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={30} orientation={i18n.dir() === "rtl" ? "right" : "left"} />
              <Tooltip /><Bar dataKey="visits" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
            </BarChart></ResponsiveContainer></CardContent></Card>
          {canViewAccounting && <Card><CardHeader><CardTitle className="text-base">{t("customers.cx.spendPerMonth")}</CardTitle></CardHeader>
            <CardContent dir="ltr" className="h-64"><ResponsiveContainer><AreaChart data={stats.months}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" /><XAxis dataKey="label" fontSize={11} /><YAxis fontSize={11} width={40} orientation={i18n.dir() === "rtl" ? "right" : "left"} />
              <Tooltip formatter={(v: any) => money(v)} /><Area dataKey="spent" stroke="var(--chart-1)" fill="var(--chart-1)" />
            </AreaChart></ResponsiveContainer></CardContent></Card>}
          <Card><CardHeader><CardTitle className="text-base">{t("customers.cx.habits")}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-7 gap-1">
                {stats.dow.map((n, i) => (
                  <div key={i} className="text-center">
                    <div className="h-16 rounded bg-muted flex items-end overflow-hidden"><div className="w-full bg-primary" style={{ height: `${(n / Math.max(1, ...stats.dow)) * 100}%` }} /></div>
                    <div className="text-[10px] mt-1 text-muted-foreground">{dayName(i)}</div>
                  </div>
                ))}
              </div>
              <div className="flex gap-px" dir="ltr">
                {stats.hours.map((n, h) => (
                  <div key={h} title={`${h}:00 · ${n}`} className="flex-1 h-6 rounded-sm bg-primary" style={{ opacity: 0.08 + (n / maxHour) * 0.92 }} />
                ))}
              </div>
              {stats.totalVisits > 0 && (
                <p className="text-sm text-muted-foreground">{t("customers.cx.favourite")}: <b>{dayName(stats.bestDay)}</b> · <b dir="ltr">{stats.bestHour}:00</b></p>
              )}
            </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">{t("customers.cx.summary")}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {canViewAccounting && <Row k={t("customers.cx.membershipSpend")} v={money(stats.membershipSpend)} />}
              <Row k={t("customers.cx.attended")} v={`${stats.attended} / ${data.reservations.length}`} />
              <Row k={t("customers.cx.unpaid")} v={visits.filter((v) => v.payment_due).length} />
              <div className="pt-2 font-medium">{t("customers.cx.topItems")}</div>
              {stats.top.length === 0 ? <p className="text-muted-foreground">—</p> : stats.top.map(([n, q]) => <Row key={n} k={n} v={`×${q}`} />)}
            </CardContent></Card>
        </TabsContent>

        <TabsContent value="visits" className="mt-4"><Card><CardContent className="p-0">
          <Table head={[t("visits.entryTime"), t("visits.exitTime"), t("visits.duration"), t("keys.code"), t("customers.cx.locker")]}
            rows={visits.map((v) => [fmtDT(v.entry_time), v.exit_time ? fmtDT(v.exit_time) : <Badge key="in">{t("customers.cx.inside")}</Badge>,
              v.duration_minutes != null ? `${v.duration_minutes} ${t("customers.cx.min")}` : "—", v.pool_keys?.key_code ?? "—", v.lockers?.code ?? "—"])} />
        </CardContent></Card></TabsContent>

        <TabsContent value="memberships" className="mt-4 space-y-3">
          {memberships.length === 0 && <Card><CardContent className="p-8 text-center text-muted-foreground">—</CardContent></Card>}
          {memberships.map((m) => {
            const pct = m.entries_total ? (m.entries_used / m.entries_total) * 100 : null;
            return (
              <Card key={m.id}><CardContent className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-medium"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: m.packages?.color ?? "var(--chart-1)" }} />{m.packages?.name}</div>
                  <div className="flex items-center gap-2"><bdi className="text-sm">{money(m.price_paid)}</bdi>
                    <Badge variant={m.status === "active" ? "default" : "secondary"}>{t(`memberships.status.${m.status}`)}</Badge></div>
                </div>
                <div className="text-xs text-muted-foreground"><bdi>{fmtD(m.starts_at)}</bdi> <span aria-hidden>{i18n.dir() === "rtl" ? "←" : "→"}</span> <bdi>{fmtD(m.expires_at)}</bdi>{m.entries_total != null && <bdi> · {m.entries_used}/{m.entries_total}</bdi>}</div>
                {pct != null && <Progress value={pct} />}
              </CardContent></Card>
            );
          })}
        </TabsContent>

        <TabsContent value="purchases" className="mt-4">
          <ShiftSalesCard
            title={t("customers.cx.purchases")}
            sales={allSales}
            canManage={canManageAccounting}
            onChanged={() => {
              qc.invalidateQueries({ queryKey: ["customer-full", id] });
              qc.invalidateQueries({ queryKey: ["customer-deletion-preview", id] });
              qc.invalidateQueries({ queryKey: ["memberships"] });
            }}
          />
        </TabsContent>

        <TabsContent value="reservations" className="mt-4"><Card><CardContent className="p-0">
          <Table head={[t("customers.cx.session"), t("customers.cx.date"), t("customers.cx.status")]}
            rows={data.reservations.map((r) => [r.session_slots?.name ?? "—", fmtDT(r.session_slots?.starts_at), <Badge key="s" variant="secondary">{r.status}</Badge>])} />
        </CardContent></Card></TabsContent>

        {canManageCustomers && <TabsContent value="related" className="mt-4"><CustomerRelatedRecords customerId={c.id} memberships={memberships} sales={data.sales} canManage={canManageAccounting} onPayments={() => setActiveTab("purchases")} /></TabsContent>}

        <TabsContent value="profile" className="mt-4"><Card><CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm p-6">
          <Info label={t("customers.fatherName")} value={c.father_name} />
          <Info label={t("customers.gender")} value={c.gender} />
          <Info label={t("customers.birthDate")} value={c.birth_date} />
          <Info label={t("customers.nationalId")} value={c.national_id} />
          <Info label={t("customers.cx.emergencyName")} value={c.emergency_contact_name || c.emergency_contact} />
          <Info label={t("customers.cx.emergencyPhone")} value={c.emergency_contact_phone} />
          <Info label={t("customers.cx.address")} value={[c.address, c.city, c.postal_code].filter(Boolean).join(", ")} />
          <Info label={t("customers.cx.swimLevel")} value={c.swim_level} />
          <Info label={t("customers.cx.medical")} value={c.medical_notes} className="md:col-span-3" />
          <Info label={t("customers.notes")} value={c.notes} className="md:col-span-3" />
          <Info label={t("customers.cx.adminNotes")} value={c.admin_notes} className="md:col-span-3" />
        </CardContent></Card></TabsContent>
      </Tabs>

      <CustomerArchiveDialog customer={archiveOpen ? c : null} onClose={() => setArchiveOpen(false)} />
      <CustomerDeleteDialog
        customer={deleteOpen ? c : null}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => nav("/app/customers")}
        onManagePayments={() => { setDeleteOpen(false); setActiveTab("purchases"); }}
        onManageRecords={() => { setDeleteOpen(false); setActiveTab("related"); }}
      />
    </div>
  );
}

function Row({ k, v }: { k: string; v: any }) {
  return <div className="flex justify-between gap-3"><span className="text-muted-foreground truncate">{k}</span><bdi className="shrink-0 font-medium">{v}</bdi></div>;
}
function Table({ head, rows }: { head: string[]; rows: any[][] }) {
  if (rows.length === 0) return <div className="p-8 text-center text-muted-foreground">—</div>;
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm">
      <thead className="bg-muted/50"><tr>{head.map((h) => <th key={h} className="p-3 text-start font-medium text-muted-foreground">{h}</th>)}</tr></thead>
      <tbody className="divide-y">{rows.map((r, i) => <tr key={i}>{r.map((cell, j) => <td key={j} className="p-3 text-start">{typeof cell === "string" || typeof cell === "number" ? <bdi>{cell}</bdi> : cell}</td>)}</tr>)}</tbody>
    </table></div>
  );
}
function Info({ label, value, className }: { label: string; value?: string | null; className?: string }) {
  return <div className={className}><div className="text-xs text-muted-foreground">{label}</div><div className="break-words font-medium"><bdi>{value || "—"}</bdi></div></div>;
}
