import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TrendingUp, Users, Activity, Download } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { downloadCsv, toCsv } from "@/lib/csv";

type LTV = {
  avg_ltv: number;
  median_ltv: number;
  customer_count: number;
  total_revenue: number;
  top: Array<{ customer_id: string; name: string; total_spend: number; orders: number }>;
};

type CohortPayload = {
  cohorts: Array<{ cohort: string; size: number; retention: Record<string, number> }>;
};

type HeatCell = { dow: number; hour: number; visits: number };

type Forecast = {
  forecast: Array<{ date: string; dow: number; predicted: number }>;
  history: Array<{ date: string; visits: number }>;
};

const DOW_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function todayMinus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function Insights() {
  const { t } = useTranslation();
  const [start, setStart] = useState(todayMinus(30));
  const [end, setEnd] = useState(todayMinus(0));

  const { data: ltv } = useQuery({
    queryKey: ["analytics-ltv"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("analytics_customer_ltv");
      if (error) throw error;
      return data as LTV;
    },
  });

  const { data: cohort } = useQuery({
    queryKey: ["analytics-cohort"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("analytics_cohort_retention");
      if (error) throw error;
      return data as CohortPayload;
    },
  });

  const { data: heatmap = [] } = useQuery({
    queryKey: ["analytics-heatmap", start, end],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("analytics_hour_heatmap", {
        _start: start,
        _end: end,
      });
      if (error) throw error;
      return (data ?? []) as HeatCell[];
    },
  });

  const { data: forecast } = useQuery({
    queryKey: ["analytics-forecast"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("analytics_attendance_forecast");
      if (error) throw error;
      return data as Forecast;
    },
  });

  const heatMax = useMemo(() => heatmap.reduce((m, c) => Math.max(m, c.visits), 0), [heatmap]);
  const heatLookup = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of heatmap) m.set(`${c.dow}:${c.hour}`, c.visits);
    return m;
  }, [heatmap]);

  const trend = useMemo(() => {
    const h = (forecast?.history ?? []).map((r) => ({ date: r.date, history: r.visits, predicted: null as number | null }));
    const f = (forecast?.forecast ?? []).map((r) => ({ date: r.date, history: null as number | null, predicted: Number(r.predicted) }));
    return [...h, ...f];
  }, [forecast]);

  const exportLtv = () => {
    if (!ltv?.top?.length) return;
    const csv = toCsv(ltv.top, [
      { key: "name", label: "Customer" },
      { key: "orders", label: "Orders" },
      { key: "total_spend", label: "Total spend" },
    ]);
    downloadCsv(`top-customers-${end}.csv`, csv);
  };

  const exportForecast = () => {
    if (!forecast) return;
    const csv = toCsv(
      [
        ...forecast.history.map((r) => ({ date: r.date, kind: "history", visits: r.visits })),
        ...forecast.forecast.map((r) => ({ date: r.date, kind: "forecast", visits: Number(r.predicted).toFixed(2) })),
      ],
      [
        { key: "date", label: "Date" },
        { key: "kind", label: "Type" },
        { key: "visits", label: "Visits" },
      ],
    );
    downloadCsv(`attendance-${end}.csv`, csv);
  };

  const exportHeatmap = () => {
    if (!heatmap.length) return;
    const rows = heatmap.map((c) => ({
      day: DOW_LABELS[c.dow],
      hour: `${c.hour}:00`,
      visits: c.visits,
    }));
    const csv = toCsv(rows, [
      { key: "day", label: "Day" },
      { key: "hour", label: "Hour" },
      { key: "visits", label: "Visits" },
    ]);
    downloadCsv(`heatmap-${start}-to-${end}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("insights.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("insights.subtitle")}</p>
        </div>
      </div>

      {/* LTV */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatTile icon={<Users className="h-4 w-4" />} label={t("insights.customers")} value={ltv?.customer_count ?? 0} />
        <StatTile icon={<TrendingUp className="h-4 w-4" />} label={t("insights.avgLtv")} value={ltv?.avg_ltv ?? 0} money />
        <StatTile icon={<TrendingUp className="h-4 w-4" />} label={t("insights.medianLtv")} value={ltv?.median_ltv ?? 0} money />
        <StatTile icon={<Activity className="h-4 w-4" />} label={t("insights.totalRevenue")} value={ltv?.total_revenue ?? 0} money />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">{t("insights.topCustomers")}</CardTitle>
          <Button size="sm" variant="outline" onClick={exportLtv}>
            <Download className="h-4 w-4 me-2" />CSV
          </Button>
        </CardHeader>
        <CardContent>
          {!ltv?.top?.length ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {ltv.top.map((r) => (
                <li key={r.customer_id} className="flex items-center justify-between py-2 text-sm">
                  <span>{r.name}</span>
                  <span className="text-muted-foreground">
                    {r.orders} {t("insights.orders")} · <span className="font-medium text-foreground">{r.total_spend}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Forecast */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">{t("insights.attendanceForecast")}</CardTitle>
          <Button size="sm" variant="outline" onClick={exportForecast}>
            <Download className="h-4 w-4 me-2" />CSV
          </Button>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend}>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="history" stroke="hsl(var(--primary))" dot={false} name={t("insights.history")} />
                <Line type="monotone" dataKey="predicted" stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" dot={false} name={t("insights.predicted")} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Heatmap */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base">{t("insights.hourHeatmap")}</CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <div>
              <Label className="text-xs">{t("common.from")}</Label>
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-8" />
            </div>
            <div>
              <Label className="text-xs">{t("common.to")}</Label>
              <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-8" />
            </div>
            <Button size="sm" variant="outline" onClick={exportHeatmap}>
              <Download className="h-4 w-4 me-2" />CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="text-xs border-separate border-spacing-0.5">
            <thead>
              <tr>
                <th className="px-1 py-1 text-start text-muted-foreground"></th>
                {Array.from({ length: 24 }).map((_, h) => (
                  <th key={h} className="px-1 py-1 text-muted-foreground font-normal w-6 text-center">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DOW_LABELS.map((label, dow) => (
                <tr key={dow}>
                  <td className="pe-2 text-muted-foreground">{label}</td>
                  {Array.from({ length: 24 }).map((_, h) => {
                    const v = heatLookup.get(`${dow}:${h}`) ?? 0;
                    const intensity = heatMax > 0 ? v / heatMax : 0;
                    return (
                      <td
                        key={h}
                        title={`${label} ${h}:00 — ${v}`}
                        className="w-6 h-6 rounded text-center"
                        style={{
                          backgroundColor: intensity > 0
                            ? `hsl(var(--primary) / ${0.1 + intensity * 0.8})`
                            : "hsl(var(--muted) / 0.4)",
                        }}
                      >
                        {v > 0 ? <span className="text-[10px] text-primary-foreground mix-blend-difference">{v}</span> : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Cohort */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("insights.cohortRetention")}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {!cohort?.cohorts?.length ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <table className="text-sm w-full">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="text-start py-1 px-2">{t("insights.cohort")}</th>
                  <th className="text-start py-1 px-2">{t("insights.size")}</th>
                  {[0, 1, 2, 3, 4, 5].map((m) => (
                    <th key={m} className="text-start py-1 px-2">M{m}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cohort.cohorts.map((c) => (
                  <tr key={c.cohort} className="border-t">
                    <td className="py-1 px-2">{c.cohort}</td>
                    <td className="py-1 px-2">{c.size}</td>
                    {[0, 1, 2, 3, 4, 5].map((m) => {
                      const retained = c.retention?.[m.toString()] ?? 0;
                      const pct = c.size > 0 ? (retained / c.size) * 100 : 0;
                      return (
                        <td
                          key={m}
                          className="py-1 px-2"
                          style={{
                            backgroundColor: pct > 0 ? `hsl(var(--primary) / ${0.05 + (pct / 100) * 0.5})` : undefined,
                          }}
                        >
                          {retained > 0 ? `${retained} (${pct.toFixed(0)}%)` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatTile({ icon, label, value, money }: { icon: React.ReactNode; label: string; value: number; money?: boolean }) {
  return (
    <Card>
      <CardContent className="py-4">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          {icon}
          <span>{label}</span>
        </div>
        <div className="text-2xl font-semibold mt-1">{money ? value.toLocaleString() : value}</div>
      </CardContent>
    </Card>
  );
}
