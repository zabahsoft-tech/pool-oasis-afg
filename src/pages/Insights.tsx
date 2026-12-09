import { appDate , calendarFor } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip as UiTooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TrendingUp, Users, Activity, Download, Crown, CalendarClock, Flame, Moon } from "lucide-react";
import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import { downloadCsv, toCsv } from "@/lib/csv";
import { Kpi, ChartCard, Empty, ChartTooltip, ShareBar, axisProps, fmtMoney, fmtNum } from "@/components/analytics/AnalyticsUI";
import { dateInput } from "@/lib/charts/periods";

type LTV = { avg_ltv: number; median_ltv: number; customer_count: number; total_revenue: number; top: Array<{ customer_id: string; name: string; total_spend: number; orders: number }> };
type CohortPayload = { cohorts: Array<{ cohort: string; size: number; retention: Record<string, number> }> };
type HeatCell = { dow: number; hour: number; visits: number };
type Forecast = { forecast: Array<{ date: string; dow: number; predicted: number }>; history: Array<{ date: string; visits: number }> };

const rpc = async <T,>(name: string, args?: Record<string, unknown>) => {
  const { data, error } = await (supabase.rpc as any)(name, args);
  if (error) throw error;
  return data as T;
};

export default function Insights() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [start, setStart] = useState(dateInput(new Date(Date.now() - 30 * 86400000)));
  const [end, setEnd] = useState(dateInput(new Date()));
  const dayName = (dow: number, style: "short" | "long" = "short") => appDate(new Date(2023, 0, 1 + dow), lang, { weekday: style });

  const ltv = useQuery({ queryKey: ["analytics-ltv"], queryFn: () => rpc<LTV>("analytics_customer_ltv") });
  const cohort = useQuery({ queryKey: ["analytics-cohort"], queryFn: () => rpc<CohortPayload>("analytics_cohort_retention") });
  const heat = useQuery({ queryKey: ["analytics-heatmap", start, end], queryFn: async () => (await rpc<HeatCell[]>("analytics_hour_heatmap", { _start: start, _end: end })) ?? [] });
  const fc = useQuery({ queryKey: ["analytics-forecast"], queryFn: () => rpc<Forecast>("analytics_attendance_forecast") });

  const heatmap = heat.data ?? [];
  const { heatMax, lookup, hours, peak, quiet } = useMemo(() => {
    const lookup = new Map<string, number>(); let heatMax = 0;
    heatmap.forEach((c) => { lookup.set(`${c.dow}:${c.hour}`, c.visits); heatMax = Math.max(heatMax, c.visits); });
    const used = heatmap.filter((c) => c.visits > 0).map((c) => c.hour);
    const hours = used.length ? Array.from({ length: Math.max(...used) - Math.min(...used) + 1 }, (_, i) => Math.min(...used) + i) : [];
    const sorted = heatmap.filter((c) => c.visits > 0).sort((a, b) => b.visits - a.visits);
    return { heatMax, lookup, hours, peak: sorted[0], quiet: sorted[sorted.length - 1] };
  }, [heatmap]);

  const trend = useMemo(() => {
    const fmt = (d: string) => appDate(new Date(d + "T12:00:00"), lang, { month: "short", day: "numeric" });
    const h = (fc.data?.history ?? []).map((r) => ({ label: fmt(r.date), history: r.visits, predicted: null as number | null }));
    const f = (fc.data?.forecast ?? []).map((r) => ({ label: fmt(r.date), history: null as number | null, predicted: Math.round(Number(r.predicted) * 10) / 10 }));
    if (h.length && f.length) h[h.length - 1].predicted = h[h.length - 1].history; // connect lines
    return { rows: [...h, ...f], todayLabel: h[h.length - 1]?.label };
  }, [fc.data, lang, calendarFor(lang)]);
  const nextTotal = (fc.data?.forecast ?? []).reduce((a, r) => a + Number(r.predicted), 0);
  const busiest = [...(fc.data?.forecast ?? [])].sort((a, b) => Number(b.predicted) - Number(a.predicted))[0];

  const cohorts = cohort.data?.cohorts ?? [];
  const maxOffset = Math.min(6, Math.max(0, ...cohorts.flatMap((c) => Object.keys(c.retention ?? {}).map(Number))));
  const top = ltv.data?.top ?? [];

  const exportLtv = () => top.length && downloadCsv(`top-customers-${end}.csv`, toCsv(top, [{ key: "name", label: "Customer" }, { key: "orders", label: "Orders" }, { key: "total_spend", label: "Total spend" }]));
  const exportHeat = () => heatmap.length && downloadCsv(`heatmap-${start}-to-${end}.csv`, toCsv(heatmap.map((c) => ({ day: dayName(c.dow, "long"), hour: `${c.hour}:00`, visits: c.visits })), [{ key: "day", label: "Day" }, { key: "hour", label: "Hour" }, { key: "visits", label: "Visits" }]));
  const exportFc = () => fc.data && downloadCsv(`attendance-${end}.csv`, toCsv([...fc.data.history.map((r) => ({ date: r.date, kind: "history", visits: r.visits })), ...fc.data.forecast.map((r) => ({ date: r.date, kind: "forecast", visits: Number(r.predicted).toFixed(1) }))], [{ key: "date", label: "Date" }, { key: "kind", label: "Type" }, { key: "visits", label: "Visits" }]));
  const csvBtn = (fn: () => unknown) => <Button size="sm" variant="ghost" onClick={fn}><Download className="h-4 w-4 me-1" />CSV</Button>;

  return (
    <div dir={i18n.dir()} className="min-w-0 space-y-5">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><TrendingUp className="h-5 w-5" /></div>
        <div><h1 className="text-2xl font-bold">{t("insights.title")}</h1><p className="text-sm text-muted-foreground">{t("insights.subtitle")}</p></div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi loading={ltv.isLoading} icon={<Users className="h-3.5 w-3.5" />} label={t("analytics.insights.customers")} value={fmtNum(ltv.data?.customer_count ?? 0)} />
        <Kpi loading={ltv.isLoading} icon={<TrendingUp className="h-3.5 w-3.5" />} label={t("analytics.insights.avgLtv")} value={fmtMoney(ltv.data?.avg_ltv ?? 0)} hint={t("analytics.insights.avgHint")} />
        <Kpi loading={ltv.isLoading} icon={<TrendingUp className="h-3.5 w-3.5" />} label={t("analytics.insights.medianLtv")} value={fmtMoney(ltv.data?.median_ltv ?? 0)} hint={t("analytics.insights.medianHint")} />
        <Kpi loading={ltv.isLoading} icon={<Activity className="h-3.5 w-3.5" />} label={t("analytics.insights.totalRevenue")} value={fmtMoney(ltv.data?.total_revenue ?? 0)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title={t("analytics.insights.forecast")} hint={t("analytics.insights.forecastHint")} action={csvBtn(exportFc)}>
          {!trend.rows.length ? <Empty height={260} /> : (<>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-muted/50 p-3"><div className="text-xs text-muted-foreground">{t("analytics.insights.expectedNext")}</div><div className="text-xl font-bold"><bdi>{fmtNum(nextTotal)}</bdi></div></div>
              <div className="rounded-lg bg-muted/50 p-3"><div className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarClock className="h-3.5 w-3.5" />{t("analytics.insights.busiestDay")}</div><div className="text-xl font-bold">{busiest ? <bdi>{appDate(new Date(busiest.date + "T12:00:00"), lang, { weekday: "long", month: "short", day: "numeric" })}</bdi> : "—"}</div></div>
            </div>
            <div className="h-[240px]" dir="ltr"><ResponsiveContainer><ComposedChart data={trend.rows} margin={{ left: 0, right: 8, top: 8 }}>
              <defs><linearGradient id="histFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" {...axisProps} minTickGap={20} /><YAxis {...axisProps} width={32} allowDecimals={false} />
              <Tooltip content={<ChartTooltip money={false} />} />
              {trend.todayLabel && <ReferenceLine x={trend.todayLabel} stroke="var(--muted-foreground)" strokeDasharray="2 4" />}
              <Area type="monotone" dataKey="history" name={t("insights.history")} stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#histFill)" dot={false} connectNulls={false} />
              <Line type="monotone" dataKey="predicted" name={t("insights.predicted")} stroke="var(--chart-3)" strokeWidth={2.5} strokeDasharray="6 4" dot={false} />
            </ComposedChart></ResponsiveContainer></div>
            <div className="mt-2 flex gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-chart-1" />{t("insights.history")}</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-5 border-t-2 border-dashed border-chart-3" />{t("insights.predicted")}</span></div>
          </>)}
        </ChartCard>

        <ChartCard title={t("analytics.insights.top")} action={csvBtn(exportLtv)}>
          {!top.length ? <Empty height={260} text={t("analytics.insights.noCustomers")} /> : (
            <ol className="space-y-3">{top.slice(0, 10).map((r, i) => (
              <li key={r.customer_id} className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i < 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{i === 0 ? <Crown className="h-3.5 w-3.5" /> : <bdi>{i + 1}</bdi>}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
                  <bdi className="font-semibold">{fmtMoney(r.total_spend)}</bdi>
                </div>
                <div className="flex items-center gap-2 ps-8"><ShareBar value={r.total_spend} max={top[0].total_spend} /><span className="shrink-0 text-xs text-muted-foreground"><bdi>{r.orders}</bdi> {t("analytics.insights.orders")}</span></div>
              </li>))}</ol>)}
        </ChartCard>
      </div>

      <ChartCard title={t("analytics.insights.heat")} hint={t("analytics.insights.heatHint")}
        action={<div className="flex flex-wrap items-center gap-2">
          <Input type="date" aria-label={t("analytics.from")} value={start} onChange={(e) => setStart(e.target.value)} className="h-8 w-auto" />
          <Input type="date" aria-label={t("analytics.to")} value={end} onChange={(e) => setEnd(e.target.value)} className="h-8 w-auto" />
          {csvBtn(exportHeat)}</div>}>
        {!hours.length ? <Empty /> : (<>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            {peak && <div className="flex items-center gap-3 rounded-lg bg-primary/10 p-3"><Flame className="h-5 w-5 text-primary" /><div><div className="text-xs text-muted-foreground">{t("analytics.insights.peak")}</div><div className="font-semibold">{dayName(peak.dow, "long")} · <bdi>{peak.hour}:00</bdi> · <bdi>{peak.visits}</bdi></div></div></div>}
            {quiet && <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-3"><Moon className="h-5 w-5 text-muted-foreground" /><div><div className="text-xs text-muted-foreground">{t("analytics.insights.quiet")}</div><div className="font-semibold">{dayName(quiet.dow, "long")} · <bdi>{quiet.hour}:00</bdi> · <bdi>{quiet.visits}</bdi></div></div></div>}
          </div>
          <div className="overflow-x-auto" dir="ltr">
            <table className="border-separate border-spacing-1 text-xs">
              <thead><tr><th />{hours.map((h) => <th key={h} className="w-8 font-normal text-muted-foreground"><bdi>{h}</bdi></th>)}</tr></thead>
              <tbody>{[6, 0, 1, 2, 3, 4, 5].map((dow) => (
                <tr key={dow}><td className="whitespace-nowrap pe-2 text-end text-muted-foreground">{dayName(dow)}</td>
                  {hours.map((h) => { const v = lookup.get(`${dow}:${h}`) ?? 0; const k = heatMax ? v / heatMax : 0; return (
                    <td key={h} className="p-0"><UiTooltip><TooltipTrigger asChild>
                      <div className="grid h-8 w-8 place-items-center rounded-md text-[10px] font-medium" style={{ background: v ? `color-mix(in oklch, var(--primary) ${Math.round(12 + k * 88)}%, transparent)` : "var(--muted)", color: k > 0.55 ? "var(--primary-foreground)" : "var(--foreground)" }}>{v || ""}</div>
                    </TooltipTrigger><TooltipContent>{dayName(dow, "long")} <bdi>{h}:00</bdi> — <bdi>{v}</bdi></TooltipContent></UiTooltip></td>); })}
                </tr>))}</tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">{t("analytics.insights.fewer")}
            {[0.15, 0.35, 0.55, 0.75, 1].map((k) => <span key={k} className="h-3 w-6 rounded-sm" style={{ background: `color-mix(in oklch, var(--primary) ${Math.round(k * 100)}%, transparent)` }} />)}
            {t("analytics.insights.more")}</div>
        </>)}
      </ChartCard>

      <ChartCard title={t("analytics.insights.cohort")} hint={t("analytics.insights.cohortHint")}>
        {!cohorts.length ? <Empty /> : (
          <Card className="overflow-x-auto border-0 shadow-none"><CardContent className="p-0">
            <Table><TableHeader><TableRow><TableHead>{t("analytics.insights.month")}</TableHead><TableHead>{t("analytics.insights.size")}</TableHead>
              {Array.from({ length: maxOffset }, (_, i) => <TableHead key={i} className="text-center">{t("analytics.insights.m", { n: i + 1 })}</TableHead>)}</TableRow></TableHeader>
              <TableBody>{cohorts.map((c) => (
                <TableRow key={c.cohort}>
                  <TableCell className="whitespace-nowrap font-medium"><bdi>{appDate(new Date(c.cohort.length === 7 ? c.cohort + "-01T12:00:00" : c.cohort), lang, { year: "numeric", month: "short" })}</bdi></TableCell>
                  <TableCell><bdi>{c.size}</bdi></TableCell>
                  {Array.from({ length: maxOffset }, (_, i) => { const r = Number(c.retention?.[String(i + 1)] ?? 0); const pct = c.size ? (r / c.size) * 100 : 0; return (
                    <TableCell key={i} className="p-1 text-center"><div className="rounded-md px-2 py-1.5 text-xs" style={{ background: r ? `color-mix(in oklch, var(--primary) ${Math.round(10 + pct * 0.8)}%, transparent)` : "transparent", color: pct > 60 ? "var(--primary-foreground)" : undefined }}>{r ? <bdi>{pct.toFixed(0)}%</bdi> : <span className="text-muted-foreground">—</span>}</div></TableCell>); })}
                </TableRow>))}</TableBody></Table>
          </CardContent></Card>)}
      </ChartCard>
    </div>
  );
}
