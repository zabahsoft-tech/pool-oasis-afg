import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { toCsv, downloadCsv } from "@/lib/csv";

export default function Reports() {
  const { t } = useTranslation();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const { data } = useQuery({
    queryKey: ["reports", date],
    queryFn: async () => {
      const start = new Date(date + "T00:00:00").toISOString();
      const end = new Date(new Date(date + "T00:00:00").getTime() + 86400000).toISOString();

      const [salesRes, shiftsRes, itemsRes] = await Promise.all([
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
      ]);

      const sales = (salesRes.data ?? []).filter((s: any) => s.status === "completed");
      const revenue = sales.reduce((s: number, x: any) => s + x.total, 0);
      const cash = sales.filter((s: any) => s.payment_method === "cash").reduce((a: number, b: any) => a + b.total, 0);
      const card = sales.filter((s: any) => s.payment_method === "card").reduce((a: number, b: any) => a + b.total, 0);
      const items = (itemsRes.data ?? []).filter((i: any) => i.sales?.status === "completed");

      const productAgg: Record<string, { name: string; qty: number; revenue: number }> = {};
      items.forEach((it: any) => {
        const name = it.kind === "product" ? it.products?.name : it.packages?.name;
        if (!name) return;
        productAgg[name] = productAgg[name] || { name, qty: 0, revenue: 0 };
        productAgg[name].qty += it.qty;
        productAgg[name].revenue += it.line_total;
      });
      const top = Object.values(productAgg).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

      return {
        revenue, cash, card,
        salesCount: sales.length,
        sales: salesRes.data ?? [],
        shifts: shiftsRes.data ?? [],
        top,
      };
    },
  });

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
        <Stat label={t("reports.revenue")} value={`${data?.revenue ?? 0} ؋`} />
        <Stat label={t("reports.salesCount")} value={data?.salesCount ?? 0} />
        <Stat label={t("pos.cash")} value={`${data?.cash ?? 0} ؋`} />
        <Stat label={t("pos.card")} value={`${data?.card ?? 0} ؋`} />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("reports.topProducts")}</CardTitle></CardHeader>
        <CardContent>
          {!data?.top.length ? <p className="text-sm text-muted-foreground">—</p> : (
            <ul className="divide-y">
              {data.top.map((p) => (
                <li key={p.name} className="py-2 flex items-center justify-between text-sm">
                  <span>{p.name}</span>
                  <span className="text-muted-foreground">×{p.qty} · {p.revenue} ؋</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("reports.shifts")}</CardTitle></CardHeader>
        <CardContent>
          {!data?.shifts.length ? <p className="text-sm text-muted-foreground">—</p> : (
            <ul className="divide-y">
              {data.shifts.map((s: any) => (
                <li key={s.id} className="py-2 flex items-center justify-between text-sm">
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
            <ul className="divide-y">
              {data.sales.map((s: any) => (
                <li key={s.id} className="py-2 flex items-center justify-between text-sm">
                  <div>
                    <div>{s.customers?.full_name ?? t("memberships.walkIn")}</div>
                    <div className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleTimeString()} · {s.payment_method}</div>
                  </div>
                  <span className={s.status === "voided" ? "line-through text-muted-foreground" : "font-medium"}>
                    {s.total} ؋
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-2xl font-bold">{value}</div>
        <div className="text-xs text-muted-foreground mt-1">{label}</div>
      </CardContent>
    </Card>
  );
}
