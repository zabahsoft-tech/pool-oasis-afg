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
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export default function Accounting() {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const now = new Date();
  const [ym, setYm] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [year, month] = ym.split("-").map(Number);

  const { data } = useQuery({
    queryKey: ["pnl", tenant?.id, year, month],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("monthly_pnl", { _year: year, _month: month });
      if (error) throw error;
      return data;
    },
    enabled: !!tenant,
  });

  const { data: history = [] } = useQuery({
    queryKey: ["pnl-history", tenant?.id, ym],
    queryFn: async () => {
      const out: any[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(year, month - 1 - i, 1);
        const { data } = await (supabase.rpc as any)("monthly_pnl", {
          _year: d.getFullYear(),
          _month: d.getMonth() + 1,
        });
        out.push({
          label: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
          revenue: data?.revenue?.total ?? 0,
          expenses: data?.total_expenses ?? 0,
          net: data?.net_profit ?? 0,
        });
      }
      return out;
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
    <div className="space-y-6">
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
        <Stat label={t("accounting.totalRevenue")} value={`${rev.total ?? 0} ؋`} tone="text-emerald-600" />
        <Stat label={t("accounting.totalExpenses")} value={`${data?.total_expenses ?? 0} ؋`} tone="text-rose-600" />
        <Stat label={t("accounting.netProfit")} value={`${data?.net_profit ?? 0} ؋`} tone={(data?.net_profit ?? 0) >= 0 ? "text-emerald-600" : "text-rose-600"} />
        <Stat label={t("accounting.salesCount")} value={rev.sales_count ?? 0} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("accounting.trend")}</CardTitle></CardHeader>
        <CardContent style={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history}>
              <XAxis dataKey="label" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="expenses" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="net" stroke="hsl(var(--muted-foreground))" strokeWidth={1} dot={false} />
            </LineChart>
          </ResponsiveContainer>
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
        <div className={`text-2xl font-bold ${tone ?? ""}`}>{value}</div>
        <div className="text-xs text-muted-foreground mt-1">{label}</div>
      </CardContent>
    </Card>
  );
}

function Row({ label, value, suffix = " ؋" }: { label: string; value: any; suffix?: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value ?? 0}{suffix}</span>
    </div>
  );
}
