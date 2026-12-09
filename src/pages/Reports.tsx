import { appDate, appDateTime , calendarFor } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, BarChart3, Wallet, Receipt, Users, TrendingUp, ShoppingBag } from "lucide-react";
import { toCsv, downloadCsv } from "@/lib/csv";
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Kpi, ChartCard, Empty, ChartTooltip, ShareBar, CHART_COLORS, axisProps, fmtMoney, fmtNum, pctDelta } from "@/components/analytics/AnalyticsUI";
import { resolvePeriod, dateInput, type PeriodKey } from "@/lib/charts/periods";
import { localDateKey } from "@/lib/charts/trend";

async function fetchAll<T>(build: (from: number, to: number) => any, cap = 10000): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < cap; i += 1000) {
    const { data, error } = await build(i, i + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}
const sum = (a: any[], f: (x: any) => number) => a.reduce((s, x) => s + f(x), 0);

export default function Reports() {
  const { t, i18n } = useTranslation();
  const [period, setPeriod] = useState<PeriodKey>("d7");
  const [from, setFrom] = useState(dateInput(new Date(Date.now() - 13 * 86400000)));
  const [to, setTo] = useState(dateInput(new Date()));
  const p = useMemo(() => resolvePeriod(period, from, to), [period, from, to]);

  const { data, isLoading } = useQuery({
    queryKey: ["reports-v2", p.start.toISOString(), p.end.toISOString()],
    queryFn: async () => {
      const s = p.start.toISOString(), e = p.end.toISOString(), ps = p.prevStart.toISOString();
      const [sales, prevSales, items, shifts, exp, prevExp, visits, prevVisits] = await Promise.all([
        fetchAll<any>((a, b) => supabase.from("sales").select("id, total, discount, payment_method, status, created_at, customers(full_name)").gte("created_at", s).lt("created_at", e).order("created_at", { ascending: false }).range(a, b)),
        fetchAll<any>((a, b) => supabase.from("sales").select("total, status").eq("status", "completed").gte("created_at", ps).lt("created_at", s).range(a, b)),
        fetchAll<any>((a, b) => supabase.from("sale_items").select("kind, qty, line_total, products(name), packages(name), sales!inner(created_at, status)").eq("sales.status", "completed").gte("sales.created_at", s).lt("sales.created_at", e).range(a, b)),
        supabase.from("cashbox_sessions").select("id, operator_id, opened_at, closed_at, closing_amount, expected_cash, variance, status").gte("opened_at", s).lt("opened_at", e).order("opened_at", { ascending: false }).limit(200),
        supabase.from("expenses").select("amount").gte("paid_at", s).lt("paid_at", e).limit(1000),
        supabase.from("expenses").select("amount").gte("paid_at", ps).lt("paid_at", s).limit(1000),
        supabase.from("visits").select("id", { count: "exact", head: true }).gte("entry_time", s).lt("entry_time", e),
        supabase.from("visits").select("id", { count: "exact", head: true }).gte("entry_time", ps).lt("entry_time", s),
      ]);
      const opIds = [...new Set((shifts.data ?? []).map((x: any) => x.operator_id))];
      const ops = opIds.length ? (await supabase.from("profiles").select("id, full_name").in("id", opIds)).data ?? [] : [];
      return { sales, prevSales, items, shifts: shifts.data ?? [], expenses: sum(exp.data ?? [], (x) => x.amount), prevExpenses: sum(prevExp.data ?? [], (x) => x.amount),
        visits: visits.count ?? 0, prevVisits: prevVisits.count ?? 0, operators: Object.fromEntries(ops.map((o: any) => [o.id, o.full_name])) };
    },
  });

  const m = useMemo(() => {
    if (!data) return null;
    const done = data.sales.filter((x) => x.status === "completed");
    const revenue = sum(done, (x) => x.total), prevRevenue = sum(data.prevSales, (x) => x.total);
    // daily trend (current vs previous, aligned by day index)
    const dayKeys = Array.from({ length: p.days }, (_, i) => localDateKey(new Date(p.start.getTime() + i * 86400000)));
    const cur = new Map(dayKeys.map((k) => [k, 0]));
    done.forEach((x) => { const k = localDateKey(x.created_at); if (cur.has(k)) cur.set(k, (cur.get(k) ?? 0) + x.total); });
    const trend = p.days === 1
      ? Array.from({ length: 24 }, (_, h) => ({ label: `${h}:00`, current: sum(done.filter((x) => new Date(x.created_at).getHours() === h), (x) => x.total) }))
      : dayKeys.map((k) => ({ label: appDate(new Date(k + "T12:00:00"), i18n.language, { month: "short", day: "numeric" }), current: cur.get(k) ?? 0 }));
    const methods = ["cash", "card"].map((k) => ({ key: k, name: t(`analytics.pay.${k}`), value: sum(done.filter((x) => x.payment_method === k), (x) => x.total) }));
    methods.push({ key: "other", name: t("analytics.pay.other"), value: sum(done.filter((x) => !["cash", "card"].includes(x.payment_method)), (x) => x.total) });
    const kinds: Record<string, number> = {};
    data.items.forEach((it) => { const k = ["entry", "product", "membership", "locker"].includes(it.kind) ? it.kind : "other"; kinds[k] = (kinds[k] ?? 0) + it.line_total; });
    const byKind = Object.entries(kinds).map(([k, v]) => ({ name: t(`analytics.kind.${k}`), value: v })).sort((a, b) => b.value - a.value);
    const agg: Record<string, { name: string; kind: string; qty: number; revenue: number }> = {};
    data.items.forEach((it) => { const name = it.products?.name ?? it.packages?.name ?? t(`analytics.kind.${it.kind}`, it.kind); const key = `${it.kind}:${name}`; agg[key] ??= { name, kind: it.kind, qty: 0, revenue: 0 }; agg[key].qty += it.qty; agg[key].revenue += it.line_total; });
    const top = Object.values(agg).sort((a, b) => b.revenue - a.revenue).slice(0, 15);
    const hourly = Array.from({ length: 24 }, (_, h) => ({ label: `${h}`, value: done.filter((x) => new Date(x.created_at).getHours() === h).length }));
    const firstH = hourly.findIndex((h) => h.value > 0), lastH = 23 - [...hourly].reverse().findIndex((h) => h.value > 0);
    return { done, revenue, prevRevenue, trend, methods: methods.filter((x) => x.value > 0), byKind, top, hourly: firstH < 0 ? [] : hourly.slice(firstH, lastH + 1),
      avg: done.length ? revenue / done.length : 0, prevAvg: data.prevSales.length ? prevRevenue / data.prevSales.length : 0 };
  }, [data, p, t, i18n.language, calendarFor(i18n.language)]);

  const exportCsv = () => {
    downloadCsv(`sales-${dateInput(p.start)}_${dateInput(new Date(p.end.getTime() - 1))}.csv`, toCsv((data?.sales ?? []).map((s: any) => ({
      id: s.id, time: s.created_at, customer: s.customers?.full_name ?? "", total: s.total, payment: s.payment_method, status: s.status,
    })), [{ key: "id", label: "Sale ID" }, { key: "time", label: "Time" }, { key: "customer", label: "Customer" }, { key: "total", label: "Total" }, { key: "payment", label: "Payment" }, { key: "status", label: "Status" }]));
  };
  const fmtTime = (d: string) => appDateTime(new Date(d), i18n.language, { dateStyle: "short", timeStyle: "short" });
  const net = (m?.revenue ?? 0) - (data?.expenses ?? 0), prevNet = (m?.prevRevenue ?? 0) - (data?.prevExpenses ?? 0);
  const methodTotal = m?.methods.reduce((a, x) => a + x.value, 0) ?? 0;

  return (
    <div dir={i18n.dir()} className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><BarChart3 className="h-5 w-5" /></div>
          <h1 className="text-2xl font-bold">{t("reports.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup type="single" variant="outline" size="sm" value={period} onValueChange={(v) => v && setPeriod(v as PeriodKey)}>
            {(["today", "d7", "d30", "d90", "custom"] as const).map((k) => <ToggleGroupItem key={k} value={k}>{t(`analytics.${k}`)}</ToggleGroupItem>)}
          </ToggleGroup>
          {period === "custom" && <>
            <Input type="date" aria-label={t("analytics.from")} className="h-9 w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" aria-label={t("analytics.to")} className="h-9 w-auto" value={to} onChange={(e) => setTo(e.target.value)} />
          </>}
          <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-4 w-4 me-2" />{t("common.export")}</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi loading={isLoading} icon={<TrendingUp className="h-3.5 w-3.5" />} label={t("analytics.revenue")} value={fmtMoney(m?.revenue ?? 0)} delta={m ? pctDelta(m.revenue, m.prevRevenue) : undefined} hint={t("analytics.hint.revenue")} />
        <Kpi loading={isLoading} icon={<Receipt className="h-3.5 w-3.5" />} label={t("analytics.sales")} value={fmtNum(m?.done.length ?? 0)} delta={m && data ? pctDelta(m.done.length, data.prevSales.length) : undefined} />
        <Kpi loading={isLoading} icon={<ShoppingBag className="h-3.5 w-3.5" />} label={t("analytics.avgTicket")} value={fmtMoney(m?.avg ?? 0)} delta={m ? pctDelta(m.avg, m.prevAvg) : undefined} hint={t("analytics.hint.avgTicket")} />
        <Kpi loading={isLoading} icon={<Users className="h-3.5 w-3.5" />} label={t("analytics.visits")} value={fmtNum(data?.visits ?? 0)} delta={data ? pctDelta(data.visits, data.prevVisits) : undefined} />
        <Kpi loading={isLoading} icon={<Wallet className="h-3.5 w-3.5" />} label={t("analytics.expenses")} value={fmtMoney(data?.expenses ?? 0)} delta={data ? pctDelta(data.expenses, data.prevExpenses) : undefined} invert />
        <Kpi loading={isLoading} icon={<TrendingUp className="h-3.5 w-3.5" />} label={t("analytics.net")} value={fmtMoney(net)} delta={data ? pctDelta(net, prevNet) : undefined} hint={t("analytics.hint.net")} />
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t("analytics.overview")}</TabsTrigger>
          <TabsTrigger value="items">{t("analytics.items")}</TabsTrigger>
          <TabsTrigger value="sales">{t("analytics.salesList")}</TabsTrigger>
          <TabsTrigger value="shifts">{t("analytics.shifts")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard className="lg:col-span-2" title={t("analytics.revenueTrend")}>
              {!m || m.revenue === 0 ? <Empty height={260} /> : (
                <div className="h-[260px]" dir="ltr"><ResponsiveContainer>
                  <AreaChart data={m.trend} margin={{ left: 0, right: 8, top: 8 }}>
                    <defs><linearGradient id="repFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" {...axisProps} minTickGap={16} />
                    <YAxis {...axisProps} width={56} tickFormatter={(v) => fmtNum(v)} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area type="monotone" name={t("analytics.revenue")} dataKey="current" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#repFill)" dot={false} activeDot={{ r: 4 }} />
                  </AreaChart>
                </ResponsiveContainer></div>)}
            </ChartCard>
            <ChartCard title={t("analytics.paymentMix")}>
              {!m?.methods.length ? <Empty height={260} /> : (<div>
                <div className="h-[170px]" dir="ltr"><ResponsiveContainer><PieChart>
                  <Pie data={m.methods} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={2} stroke="var(--background)">
                    {m.methods.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % 5]} />)}
                  </Pie><Tooltip content={<ChartTooltip label={null} />} /></PieChart></ResponsiveContainer></div>
                <ul className="mt-2 space-y-1.5 text-sm">{m.methods.map((x, i) => <li key={x.key} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i % 5] }} />{x.name}<bdi className="ms-auto font-medium">{fmtMoney(x.value)}</bdi><bdi className="w-10 text-end text-xs text-muted-foreground">{methodTotal ? Math.round((x.value / methodTotal) * 100) : 0}%</bdi></li>)}</ul>
              </div>)}
            </ChartCard>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title={t("analytics.byCategory")}>
              {!m?.byKind.length ? <Empty /> : <div className="space-y-3">{m.byKind.map((k, i) => (
                <div key={k.name} className="space-y-1"><div className="flex justify-between text-sm"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i % 5] }} />{k.name}</span><bdi className="font-medium">{fmtMoney(k.value)}</bdi></div><ShareBar value={k.value} max={m.byKind[0].value} /></div>))}</div>}
            </ChartCard>
            <ChartCard title={t("analytics.hourly")}>
              {!m?.hourly.length ? <Empty /> : <div className="h-[220px]" dir="ltr"><ResponsiveContainer><BarChart data={m.hourly}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" {...axisProps} /><YAxis {...axisProps} width={32} allowDecimals={false} />
                <Tooltip content={<ChartTooltip money={false} />} cursor={{ fill: "var(--muted)" }} />
                <Bar dataKey="value" name={t("analytics.sales")} fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
              </BarChart></ResponsiveContainer></div>}
            </ChartCard>
          </div>
        </TabsContent>

        <TabsContent value="items" className="mt-4">
          <Card><CardContent className="p-0">{!m?.top.length ? <div className="p-4"><Empty /></div> : (
            <Table><TableHeader><TableRow><TableHead className="w-10">#</TableHead><TableHead>{t("analytics.item")}</TableHead><TableHead>{t("analytics.qty")}</TableHead><TableHead>{t("analytics.revenue")}</TableHead><TableHead className="w-1/4">{t("analytics.share")}</TableHead></TableRow></TableHeader>
              <TableBody>{m.top.map((it, i) => <TableRow key={it.kind + it.name}><TableCell className="text-muted-foreground"><bdi>{i + 1}</bdi></TableCell><TableCell><div className="font-medium">{it.name}</div><div className="text-xs text-muted-foreground">{t(`analytics.kind.${it.kind}`, it.kind)}</div></TableCell><TableCell><bdi>{fmtNum(it.qty)}</bdi></TableCell><TableCell className="font-semibold"><bdi>{fmtMoney(it.revenue)}</bdi></TableCell><TableCell><div className="flex items-center gap-2"><ShareBar value={it.revenue} max={m.top[0].revenue} /><bdi className="w-10 text-xs text-muted-foreground">{m.revenue ? Math.round((it.revenue / m.revenue) * 100) : 0}%</bdi></div></TableCell></TableRow>)}</TableBody></Table>)}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="sales" className="mt-4">
          <Card><CardContent className="p-0">{!data?.sales.length ? <div className="p-4"><Empty /></div> : (
            <Table><TableHeader><TableRow><TableHead>{t("analytics.time")}</TableHead><TableHead>{t("analytics.customer")}</TableHead><TableHead>{t("analytics.method")}</TableHead><TableHead>{t("analytics.status")}</TableHead><TableHead>{t("analytics.total")}</TableHead></TableRow></TableHeader>
              <TableBody>{data.sales.slice(0, 300).map((s: any) => <TableRow key={s.id}><TableCell className="whitespace-nowrap text-xs"><bdi>{fmtTime(s.created_at)}</bdi></TableCell><TableCell>{s.customers?.full_name ?? <span className="text-muted-foreground">{t("analytics.walkIn")}</span>}</TableCell><TableCell>{t(`analytics.pay.${["cash", "card"].includes(s.payment_method) ? s.payment_method : "other"}`)}</TableCell><TableCell><Badge variant={s.status === "completed" ? "secondary" : "outline"}>{String(t(`analytics.st.${s.status}`, s.status))}</Badge></TableCell><TableCell className={`font-semibold ${s.status !== "completed" ? "text-muted-foreground line-through" : ""}`}><bdi>{fmtMoney(s.total)}</bdi></TableCell></TableRow>)}</TableBody></Table>)}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="shifts" className="mt-4">
          <Card><CardContent className="p-0">{!data?.shifts.length ? <div className="p-4"><Empty /></div> : (
            <Table><TableHeader><TableRow><TableHead>{t("analytics.operator")}</TableHead><TableHead>{t("analytics.opened")}</TableHead><TableHead>{t("analytics.closed")}</TableHead><TableHead>{t("analytics.expected")}</TableHead><TableHead>{t("analytics.counted")}</TableHead><TableHead>{t("analytics.variance")}</TableHead></TableRow></TableHeader>
              <TableBody>{data.shifts.map((s: any) => <TableRow key={s.id}><TableCell>{data.operators[s.operator_id] ?? "—"}</TableCell><TableCell className="text-xs"><bdi>{fmtTime(s.opened_at)}</bdi></TableCell><TableCell className="text-xs">{s.closed_at ? <bdi>{fmtTime(s.closed_at)}</bdi> : <Badge>{t("shifts.open")}</Badge>}</TableCell><TableCell><bdi>{s.expected_cash != null ? fmtMoney(s.expected_cash) : "—"}</bdi></TableCell><TableCell><bdi>{s.closing_amount != null ? fmtMoney(s.closing_amount) : "—"}</bdi></TableCell><TableCell className={s.variance ? (s.variance < 0 ? "text-destructive" : "text-primary") : ""}><bdi>{s.variance != null ? `${s.variance > 0 ? "+" : ""}${fmtMoney(s.variance)}` : "—"}</bdi></TableCell></TableRow>)}</TableBody></Table>)}
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
