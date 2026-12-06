import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, ArrowUp, ArrowDown } from "lucide-react";
import { toCsv, downloadCsv } from "@/lib/csv";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";

const PIE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent-foreground))",
  "hsl(var(--muted-foreground))",
];

export default function Reports() {
  const { t } = useTranslation();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const { data } = useQuery({
    queryKey: ["reports", date],
    queryFn: async () => {
      const baseDay = new Date(date + "T00:00:00");
      const start = baseDay.toISOString();
      const end = new Date(baseDay.getTime() + 86400000).toISOString();
      const weekStart = new Date(baseDay.getTime() - 6 * 86400000).toISOString();
      const yStart = new Date(baseDay.getTime() - 86400000).toISOString();

      const [salesRes, shiftsRes, itemsRes, weekRes, yRes] = await Promise.all([
        supabase.from("sales")
          .select("id, total, payment_method, status, created_at, customers(full_name)")
          .gte("created_at", start).lt("created_at", end)
          .order("created_at", { ascending: false }),
        supabase.from("cashbox_sessions")
          .select("id, operator_id, opened_at, closed_at, opening_float, closing_amount, expected_cash, variance, status")
          .gte("opened_at", start).lt("opened_at", end)
          .order("opened_at", { ascending: false }),
        supabase.from("sale_items")
          .select("kind, qty, line_total, products(name), packages(name), sales!inner(created_at, status)")
          .gte("sales.created_at", start).lt("sales.created_at", end),
        supabase.from("sales")
          .select("total, status, created_at")
          .gte("created_at", weekStart).lt("created_at", end),
        supabase.from("sales")
          .select("total, status")
          .gte("created_at", yStart).lt("created_at", start),
      ]);

      const sales = (salesRes.data ?? []).filter((s: any) => s.status === "completed");
      const revenue = sales.reduce((s: number, x: any) => s + Number(x.total), 0);
      const cash = sales.filter((s: any) => s.payment_method === "cash").reduce((a: number, b: any) => a + Number(b.total), 0);
      const card = sales.filter((s: any) => s.payment_method === "card").reduce((a: number, b: any) => a + Number(b.total), 0);
      const other = sales.filter((s: any) => s.payment_method !== "cash" && s.payment_method !== "card").reduce((a: number, b: any) => a + Number(b.total), 0);

      const items = (itemsRes.data ?? []).filter((i: any) => i.sales?.status === "completed");
      const productAgg: Record<string, { name: string; qty: number; revenue: number }> = {};
      items.forEach((it: any) => {
        const name = it.kind === "product" ? it.products?.name : it.packages?.name;
        if (!name) return;
        productAgg[name] = productAgg[name] || { name, qty: 0, revenue: 0 };
        productAgg[name].qty += it.qty;
        productAgg[name].revenue += Number(it.line_total);
      });
      const top = Object.values(productAgg).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

      // Hourly buckets
      const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: `${h}:00`, revenue: 0 }));
      sales.forEach((s: any) => {
        const h = new Date(s.created_at).getHours();
        hourly[h].revenue += Number(s.total);
      });

      // 7-day trend
      const weekSales = (weekRes.data ?? []).filter((s: any) => s.status === "completed");
      const trend = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(baseDay.getTime() - (6 - i) * 86400000);
        const key = d.toISOString().slice(0, 10);
        return { label: key.slice(5), key, revenue: 0, count: 0 };
      });
      weekSales.forEach((s: any) => {
        const key = new Date(s.created_at).toISOString().slice(0, 10);
        const row = trend.find((r) => r.key === key);
        if (row) { row.revenue += Number(s.total); row.count += 1; }
      });

      // Yesterday
      const ySales = (yRes.data ?? []).filter((s: any) => s.status === "completed");
      const yRevenue = ySales.reduce((a: number, b: any) => a + Number(b.total), 0);

      return {
        revenue, cash, card, other,
        salesCount: sales.length,
        sales: salesRes.data ?? [],
        shifts: shiftsRes.data ?? [],
        top, hourly, trend,
        yRevenue, ySalesCount: ySales.length,
      };
    },
  });

  const paymentData = useMemo(() => {
    if (!data) return [];
    return [
      { name: t("reports.cash"), value: data.cash },
      { name: t("reports.card"), value: data.card },
      { name: t("reports.other"), value: data.other },
    ].filter((d) => d.value > 0);
  }, [data, t]);

  const revDelta = data ? pctDelta(data.revenue, data.yRevenue) : null;
  const countDelta = data ? pctDelta(data.salesCount, data.ySalesCount) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("reports.title")}</h1>
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label>{t("reports.date")}</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <Button variant="outline" onClick={() => {
            const csv = toCsv((data?.sales ?? []).map((s: any) => ({
              id: s.id, time: s.created_at, customer: s.customers?.full_name ?? "",
              total: s.total, payment: s.payment_method, status: s.status,
            })), [
              { key: "id", label: "Sale ID" },
              { key: "time", label: "Time" },
              { key: "customer", label: "Customer" },
              { key: "total", label: "Total" },
              { key: "payment", label: "Payment" },
              { key: "status", label: "Status" },
            ]);
            downloadCsv(`sales-${date}.csv`, csv);
          }}>
            <Download className="h-4 w-4 me-2" />{t("common.export")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label={t("reports.revenue")} value={`${data?.revenue ?? 0} ؋`} delta={revDelta} />
        <Stat label={t("reports.salesCount")} value={data?.salesCount ?? 0} delta={countDelta} />
        <Stat label={t("reports.cash")} value={`${data?.cash ?? 0} ؋`} />
        <Stat label={t("reports.card")} value={`${data?.card ?? 0} ؋`} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">{t("reports.trend7d")}</CardTitle></CardHeader>
          <CardContent style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.trend ?? []}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#revFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t("reports.paymentMix")}</CardTitle></CardHeader>
          <CardContent style={{ height: 240 }}>
            {paymentData.length === 0 ? (
              <EmptyChart />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={paymentData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {paymentData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">{t("reports.hourly")}</CardTitle></CardHeader>
          <CardContent style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.hourly ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="hour" fontSize={10} interval={2} />
                <YAxis fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t("reports.topProducts")}</CardTitle></CardHeader>
          <CardContent style={{ height: 240 }}>
            {!data?.top.length ? <EmptyChart /> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.top} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" fontSize={11} />
                  <YAxis type="category" dataKey="name" fontSize={11} width={100} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("reports.shifts")}</CardTitle></CardHeader>
        <CardContent>
          {!data?.shifts.length ? <p className="text-sm text-muted-foreground">—</p> : (
            <ul className="divide-y">
              {data.shifts.map((s: any) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                  <div>
                    <div>{new Date(s.opened_at).toLocaleTimeString()} {s.closed_at ? `→ ${new Date(s.closed_at).toLocaleTimeString()}` : ""}</div>
                    <div className="text-xs text-muted-foreground">
                      {t("pos.openingFloat")}: {s.opening_float} ؋
                      {s.closing_amount != null && ` · ${t("pos.closingAmount")}: ${s.closing_amount} ؋`}
                      {s.expected_cash != null && ` · ${t("reports.expected")}: ${s.expected_cash} ؋`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.variance != null && (
                      <Badge variant={s.variance === 0 ? "default" : "destructive"}>
                        {t("pos.variance")}: {s.variance > 0 ? "+" : ""}{s.variance} ؋
                      </Badge>
                    )}
                    <Badge variant={s.status === "open" ? "secondary" : "outline"}>{s.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("reports.sales")}</CardTitle></CardHeader>
        <CardContent>
          {!data?.sales.length ? <p className="text-sm text-muted-foreground">—</p> : (
            <ul className="divide-y max-h-96 overflow-auto">
              {data.sales.map((s: any) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                  <div>
                    <div>{s.customers?.full_name ?? t("memberships.walkIn")}</div>
                    <div className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleTimeString()} · {s.payment_method}</div>
                  </div>
                  <bdi dir="ltr" className={s.status === "voided" ? "line-through text-muted-foreground" : "font-medium"}>
                    {s.total} ؋
                  </bdi>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function pctDelta(curr: number, prev: number): number | null {
  if (!prev) return curr > 0 ? 100 : null;
  return Math.round(((curr - prev) / prev) * 100);
}

function Stat({ label, value, delta }: { label: string; value: any; delta?: number | null }) {
  const { t } = useTranslation();
  const positive = delta != null && delta >= 0;
  return (
    <Card>
      <CardContent className="p-4">
        <bdi dir="ltr" className="block text-2xl font-bold">{value}</bdi>
        <div className="flex items-center justify-between mt-1">
          <div className="text-xs text-muted-foreground">{label}</div>
          {delta != null && (
            <span className={`inline-flex items-center text-xs font-medium ${positive ? "text-emerald-600" : "text-rose-600"}`}>
              {positive ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
              {Math.abs(delta)}% <span className="text-muted-foreground ms-1">{t("reports.vsYesterday")}</span>
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyChart() {
  const { t } = useTranslation();
  return <div className="h-full flex items-center justify-center text-sm text-muted-foreground">{t("reports.noData")}</div>;
}
