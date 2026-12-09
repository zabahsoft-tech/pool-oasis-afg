import { appDateTime } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, Eye, Search } from "lucide-react";
import { toCsv, downloadCsv } from "@/lib/csv";
import { visitPaymentSummary, visitSales, type SaleLite } from "@/lib/visits/visitPayments";

const money = (n: number) => new Intl.NumberFormat().format(n);
const minutes = (v: any) => v.exit_time ? Math.round((new Date(v.exit_time).getTime() - new Date(v.entry_time).getTime()) / 60000) : null;

export default function VisitsHistory() {
  const { t, i18n } = useTranslation();
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["visits-history-full", from, to],
    queryFn: async () => {
      const start = new Date(from + "T00:00:00").toISOString();
      const end = new Date(new Date(to + "T00:00:00").getTime() + 86400000).toISOString();
      const { data: visits } = await supabase.from("visits")
        .select("id, customer_id, entry_time, exit_time, payment_due, operator_id, membership_id, customers(full_name, member_code, phone), pool_keys(key_code), lockers(code), memberships(packages(name))")
        .gte("entry_time", start).lt("entry_time", end).order("entry_time", { ascending: false }).limit(500);
      const vs = (visits ?? []) as any[];
      const ids = vs.map((v) => v.id);
      const custIds = [...new Set(vs.map((v) => v.customer_id))];
      const opIds = [...new Set(vs.map((v) => v.operator_id).filter(Boolean))];
      const saleEnd = new Date(new Date(end).getTime() + 86400000).toISOString();
      const [ch, sl, ops] = await Promise.all([
        ids.length ? supabase.from("visit_charges").select("id, visit_id, name, qty, unit_price, line_total, settled_sale_id, created_at").in("visit_id", ids) : Promise.resolve({ data: [] }),
        custIds.length ? supabase.from("sales").select("id, customer_id, created_at, total, status, payment_method, sale_items(kind, qty, unit_price, line_total, products(name), packages(name))").in("customer_id", custIds).gte("created_at", start).lt("created_at", saleEnd).limit(1000) : Promise.resolve({ data: [] }),
        opIds.length ? supabase.from("profiles").select("id, full_name").in("id", opIds as string[]) : Promise.resolve({ data: [] }),
      ]);
      return { visits: vs, charges: (ch.data ?? []) as any[], sales: (sl.data ?? []) as any[], operators: Object.fromEntries(((ops.data ?? []) as any[]).map((p) => [p.id, p.full_name])) };
    },
  });

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.visits.map((v) => ({ v, pay: visitPaymentSummary(v, data.charges, data.sales as SaleLite[]) }))
      .filter(({ v }) => !needle || [v.customers?.full_name, v.customers?.member_code, v.pool_keys?.key_code, v.customers?.phone].some((x) => String(x ?? "").toLowerCase().includes(needle)));
  }, [data, q]);
  const totals = rows.reduce((a, r) => ({ paid: a.paid + r.pay.paid, unpaid: a.unpaid + r.pay.unpaid }), { paid: 0, unpaid: 0 });

  const exportCsv = () => {
    downloadCsv(`visits-${from}_${to}.csv`, toCsv(rows.map(({ v, pay }) => ({
      entry: v.entry_time, exit: v.exit_time ?? "", customer: v.customers?.full_name ?? "", member_code: v.customers?.member_code ?? "",
      key: v.pool_keys?.key_code ?? "", locker: v.lockers?.code ?? "", duration_min: minutes(v) ?? "", paid: pay.paid, unpaid: pay.unpaid, total: pay.total,
    })), [
      { key: "entry", label: "Entry" }, { key: "exit", label: "Exit" }, { key: "customer", label: "Customer" }, { key: "member_code", label: "Member code" },
      { key: "key", label: "Key" }, { key: "locker", label: "Locker" }, { key: "duration_min", label: "Duration (min)" },
      { key: "paid", label: "Paid" }, { key: "unpaid", label: "Unpaid" }, { key: "total", label: "Total" },
    ]));
  };

  const open = rows.find((r) => r.v.id === openId);
  const fmt = (d?: string | null) => d ? appDateTime(new Date(d), i18n.language, { dateStyle: "medium", timeStyle: "short" }) : "—";

  return (
    <div dir={i18n.dir()} className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("visits.history")}</h1>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1"><Label>{t("visits.from")}</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><Label>{t("visits.to")}</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4 me-2" />{t("common.export")}</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[["visits", rows.length], ["revenue", totals.paid], ["outstanding", totals.unpaid]].map(([k, n]) => (
          <Card key={k as string}><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t(`visitHistory.${k}`)}</div><div className={`text-2xl font-bold ${k === "outstanding" && (n as number) > 0 ? "text-destructive" : ""}`}><bdi>{money(n as number)}</bdi></div></CardContent></Card>
        ))}
      </div>

      <div className="relative max-w-sm"><Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("visitHistory.search")} /></div>

      <Card><CardContent className="p-0">
        {isLoading ? <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div> :
          rows.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">{t("visitHistory.noVisits")}</p> : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>{t("visitHistory.customer")}</TableHead><TableHead>{t("visitHistory.key")}</TableHead><TableHead>{t("visitHistory.entry")}</TableHead>
              <TableHead>{t("visitHistory.exit")}</TableHead><TableHead>{t("visitHistory.duration")}</TableHead><TableHead>{t("visitHistory.membership")}</TableHead>
              <TableHead>{t("visitHistory.paid")}</TableHead><TableHead>{t("visitHistory.unpaid")}</TableHead><TableHead>{t("visitHistory.total")}</TableHead><TableHead />
            </TableRow></TableHeader>
            <TableBody>
              {rows.map(({ v, pay }) => (
                <TableRow key={v.id}>
                  <TableCell><div className="font-medium">{v.customers?.full_name ?? "—"}</div><div className="text-xs text-muted-foreground"><bdi>{v.customers?.member_code}</bdi></div></TableCell>
                  <TableCell><bdi>{v.pool_keys?.key_code ?? "—"}</bdi>{v.lockers?.code && <div className="text-xs text-muted-foreground">{t("visitHistory.locker")} <bdi>{v.lockers.code}</bdi></div>}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs"><bdi>{fmt(v.entry_time)}</bdi></TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{v.exit_time ? <bdi>{fmt(v.exit_time)}</bdi> : <Badge>{t("visitHistory.inside")}</Badge>}</TableCell>
                  <TableCell className="text-xs">{minutes(v) != null ? <bdi>{minutes(v)} {t("common.minutes")}</bdi> : "—"}</TableCell>
                  <TableCell className="text-xs">{v.memberships?.packages?.name ?? <span className="text-muted-foreground">{t("visitHistory.walkIn")}</span>}</TableCell>
                  <TableCell><bdi>{money(pay.paid)}</bdi></TableCell>
                  <TableCell>{pay.unpaid > 0 || pay.entryDue ? <span className="text-destructive"><bdi>{money(pay.unpaid)}</bdi>{pay.entryDue && <div className="text-xs">{t("visitHistory.entryDue")}</div>}</span> : <bdi>0</bdi>}</TableCell>
                  <TableCell className="font-semibold"><bdi>{money(pay.total)}</bdi></TableCell>
                  <TableCell><Button size="sm" variant="outline" onClick={() => setOpenId(v.id)}><Eye className="h-4 w-4 me-1" />{t("visitHistory.view")}</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>)}
      </CardContent></Card>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent dir={i18n.dir()} className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {open && data && (() => {
            const { v, pay } = open;
            const charges = data.charges.filter((c) => c.visit_id === v.id);
            const sales = visitSales(v, data.charges, data.sales as SaleLite[]) as any[];
            const info: [string, React.ReactNode][] = [
              [t("visitHistory.customer"), <>{v.customers?.full_name} · <bdi>{v.customers?.member_code}</bdi></>],
              [t("visitHistory.phone"), <bdi>{v.customers?.phone ?? "—"}</bdi>],
              [t("visitHistory.key"), <bdi>{v.pool_keys?.key_code ?? "—"}</bdi>],
              [t("visitHistory.locker"), <bdi>{v.lockers?.code ?? "—"}</bdi>],
              [t("visitHistory.entry"), <bdi>{fmt(v.entry_time)}</bdi>],
              [t("visitHistory.exit"), v.exit_time ? <bdi>{fmt(v.exit_time)}</bdi> : t("visitHistory.inside")],
              [t("visitHistory.duration"), minutes(v) != null ? <bdi>{minutes(v)} {t("common.minutes")}</bdi> : "—"],
              [t("visitHistory.membership"), v.memberships?.packages?.name ?? t("visitHistory.walkIn")],
              [t("visitHistory.operator"), data.operators[v.operator_id] ?? "—"],
              [t("visitHistory.status"), pay.entryDue ? <span className="text-destructive">{t("visitHistory.entryDue")}</span> : v.membership_id ? t("visitHistory.entryCovered") : t("visitHistory.entryPaid")],
            ];
            return (<>
              <DialogHeader><DialogTitle>{t("visitHistory.details")}</DialogTitle></DialogHeader>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {info.map(([k, val]) => <div key={k} className="flex justify-between gap-3 border-b py-1.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-end font-medium">{val}</dd></div>)}
              </dl>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[["paid", pay.paid], ["unpaid", pay.unpaid], ["total", pay.total]].map(([k, n]) => <div key={k as string} className="rounded-lg bg-muted/50 p-3"><div className="text-xs text-muted-foreground">{t(`visitHistory.${k}`)}</div><div className="text-lg font-bold"><bdi>{money(n as number)}</bdi></div></div>)}
              </div>
              <section className="space-y-2"><h3 className="font-semibold">{t("visitHistory.charges")}</h3>
                {charges.length === 0 ? <p className="text-sm text-muted-foreground">{t("visitHistory.noCharges")}</p> :
                  <Table><TableHeader><TableRow><TableHead>{t("shifts.item")}</TableHead><TableHead>{t("visitHistory.qty")}</TableHead><TableHead>{t("visitHistory.amount")}</TableHead><TableHead>{t("visitHistory.status")}</TableHead></TableRow></TableHeader>
                    <TableBody>{charges.map((c) => <TableRow key={c.id}><TableCell>{c.name}</TableCell><TableCell><bdi>{c.qty}</bdi></TableCell><TableCell><bdi>{money(c.line_total)}</bdi></TableCell><TableCell><Badge variant={c.settled_sale_id ? "secondary" : "destructive"}>{c.settled_sale_id ? t("visitHistory.settled") : t("visitHistory.open")}</Badge></TableCell></TableRow>)}</TableBody></Table>}
              </section>
              <section className="space-y-2"><h3 className="font-semibold">{t("visitHistory.payments")}</h3>
                {sales.length === 0 ? <p className="text-sm text-muted-foreground">{t("visitHistory.noPayments")}</p> : sales.map((s) => (
                  <div key={s.id} className="rounded-lg border p-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-2"><span className="text-muted-foreground"><bdi>{fmt(s.created_at)}</bdi> · {String(t(`pos.${s.payment_method}`, s.payment_method))}</span><bdi className="font-semibold">{money(s.total)}</bdi></div>
                    <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">{(s.sale_items ?? []).map((it: any, i: number) => <li key={i} className="flex justify-between gap-2"><span>{it.products?.name ?? it.packages?.name ?? String(t(`pos.kind.${it.kind}`, it.kind))} × <bdi>{it.qty}</bdi></span><bdi>{money(it.line_total)}</bdi></li>)}</ul>
                  </div>))}
              </section>
            </>);
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
