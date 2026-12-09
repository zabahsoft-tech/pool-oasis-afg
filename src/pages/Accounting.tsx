import { appDate , calendarFor } from '@/lib/dates/calendar';
import { Link } from "react-router-dom";
import { CashOnHandCard } from "@/components/accounts/CashOnHandCard";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { toCsv, downloadCsv } from "@/lib/csv";
import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { ChartState } from "@/components/charts/ChartStates";
import { MoneyTooltip } from "@/components/charts/MoneyTooltip";
import { hasChartValues } from "@/lib/charts/trend";

export default function Accounting() {
  const { t, i18n } = useTranslation();
  const { tenant, canManageAccounting } = useAuth();
  const now = new Date();
  const [ym, setYm] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [year, month] = ym.split("-").map(Number);

  const { data, isError, refetch } = useQuery({
    queryKey: ["pnl", tenant?.id, year, month],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("monthly_pnl", { _year: year, _month: month });
      if (error) throw error;
      return data;
    },
    enabled: !!tenant,
  });

  const { data: history = [], isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = useQuery({
    queryKey: ["pnl-history", tenant?.id, ym, i18n.language, calendarFor(i18n.language)],
    queryFn: async () => {
      const months = Array.from({ length: 6 }, (_, index) => new Date(year, month - 6 + index, 1));
      const results = await Promise.all(months.map((date) =>
        (supabase.rpc as any)("monthly_pnl", { _year: date.getFullYear(), _month: date.getMonth() + 1 }),
      ));
      return results.map(({ data, error }, index) => {
        if (error) throw error;
        const date = months[index];
        return {
          label: appDate(date, i18n.language, { month: "short", year: "2-digit" }),
          revenue: data?.revenue?.total ?? 0,
          expenses: data?.total_expenses ?? 0,
          net: data?.net_profit ?? 0,
        };
      });
    },
    enabled: !!tenant,
  });

  const exportCsv = () => {
    if (!data) return;
    const rev = data.revenue ?? {};
    const exp = data.expenses_by_category ?? {};
    const rows = [
      { line: "Cash revenue", amount: rev.cash ?? 0 },
      { line: "Card revenue", amount: rev.card ?? 0 },
      { line: "Other revenue", amount: rev.other ?? 0 },
      { line: "Product revenue", amount: rev.product ?? 0 },
      { line: "Membership revenue", amount: rev.membership ?? 0 },
      { line: "Total revenue", amount: rev.total ?? 0 },
      ...Object.entries(exp).map(([k, v]) => ({ line: `Expense: ${k}`, amount: v as number })),
      { line: "Total expenses", amount: data.total_expenses ?? 0 },
      { line: "Net profit", amount: data.net_profit ?? 0 },
    ];
    downloadCsv(`accounting-${ym}.csv`, toCsv(rows, [
      { key: "line", label: "Line item" },
      { key: "amount", label: "Amount" },
    ]));
  };

  const rev = data?.revenue ?? {};
  const exp = data?.expenses_by_category ?? {};

  return (
    <div className="space-y-6" dir={i18n.dir()}>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("accounting.title")}</h1>
        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label>{t("accounting.month")}</Label>
            <Input type="month" value={ym} onChange={(e) => setYm(e.target.value)} />
          </div>
          <Button variant="outline" onClick={exportCsv} disabled={!data}>
            <Download className="h-4 w-4 me-2" />{t("common.export")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label={t("accounting.totalRevenue")} value={`${rev.total ?? 0} ؋`} tone="text-primary" />
        <Stat label={t("accounting.totalExpenses")} value={`${data?.total_expenses ?? 0} ؋`} tone="text-destructive" />
        <Stat label={t("accounting.netProfit")} value={`${data?.net_profit ?? 0} ؋`} tone={(data?.net_profit ?? 0) >= 0 ? "text-primary" : "text-destructive"} />
        <Stat label={t("accounting.salesCount")} value={rev.sales_count ?? 0} />
      </div>

      {data && !isError && <section className="space-y-4 border-y py-5">
        <h2 className="text-lg font-semibold">{t("financeClarity.profitTitle")}</h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          {[["revenue", rev.total ?? 0], ["costs", -(data.total_expenses ?? 0)], [(data.net_profit ?? 0) < 0 ? "loss" : "profit", data.net_profit ?? 0]].map(([key, value]) => <div key={String(key)}><dt className="text-sm text-muted-foreground">{t(`financeClarity.${key}`)}</dt><dd className={`text-xl font-semibold mt-1 ${Number(value) < 0 ? "text-destructive" : "text-primary"}`}><bdi>{Number(value).toLocaleString(i18n.language)} AFN</bdi></dd></div>)}
        </dl>
        <p className="text-sm text-muted-foreground leading-relaxed">{t("financeClarity.profitHint")}</p>
        <p className="text-sm border-s-2 border-primary ps-3 leading-relaxed">{t("financeClarity.limitation")}</p>
        {canManageAccounting && <Button asChild variant="outline"><Link to="/app/money-accounts#ledger">{t("financeClarity.ledgerLink")}</Link></Button>}
      </section>}
      <CashOnHandCard />

      {(isError || historyError) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm">
          <span>{t("charts.loadError")}</span>
          <Button variant="outline" size="sm" onClick={() => { if (isError) refetch(); if (historyError) refetchHistory(); }}>{t("charts.retry")}</Button>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div><CardTitle className="text-base">{t("accounting.trend")}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{t("charts.sixMonthComparison")}</p></div>
          <bdi className="text-sm font-semibold">{history.reduce((sum, point) => sum + point.revenue, 0).toLocaleString(i18n.language)} AFN</bdi>
        </CardHeader>
        <CardContent>
          <ChartState
            loading={historyLoading}
            error={historyError}
            empty={!historyLoading && !historyError && !hasChartValues(history, ["revenue", "expenses", "net"])}
            onRetry={() => refetchHistory()}
            className="h-72"
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={history} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="accountingRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} width={52} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(value) => Number(value).toLocaleString(i18n.language, { notation: "compact" })} />
                <Tooltip content={<MoneyTooltip />} cursor={{ stroke: "var(--border)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area name={t("charts.revenue")} type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={2.5} fill="url(#accountingRevenueFill)" dot={false} activeDot={{ r: 4 }} />
                <Line name={t("charts.expenses")} type="monotone" dataKey="expenses" stroke="var(--destructive)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                <Line name={t("charts.netProfit")} type="monotone" dataKey="net" stroke="var(--chart-2)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartState>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">{t("accounting.revenueBreakdown")}</CardTitle></CardHeader>
          <CardContent>
            <Row label={t("pos.cash")} value={rev.cash} />
            <Row label={t("pos.card")} value={rev.card} />
            <Row label={t("pos.otherPay")} value={rev.other} />
            <hr className="my-2" />
            <Row label={t("accounting.productRevenue")} value={rev.product} />
            <Row label={t("accounting.membershipRevenue")} value={rev.membership} />
            <Row label={t("accounting.membershipsSold")} value={rev.memberships_sold} suffix="" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t("accounting.expensesByCategory")}</CardTitle></CardHeader>
          <CardContent>
            {Object.keys(exp).length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              Object.entries(exp).map(([k, v]) => (
                <Row key={k} label={t(`expenses.cat.${k}`)} value={v as number} />
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: any; tone?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <bdi dir="ltr" className={`block text-2xl font-bold ${tone ?? ""}`}>{value}</bdi>
        <div className="text-xs text-muted-foreground mt-1">{label}</div>
      </CardContent>
    </Card>
  );
}

function Row({ label, value, suffix = " ؋" }: { label: string; value: any; suffix?: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <bdi dir="ltr" className="font-medium">{value ?? 0}{suffix}</bdi>
    </div>
  );
}
