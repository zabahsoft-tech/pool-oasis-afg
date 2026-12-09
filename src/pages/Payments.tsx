import { appDate, appDateTime } from '@/lib/dates/calendar';
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, CircleDollarSign, Eye, FilterX, Loader2, Pencil, Plus, Receipt, RefreshCw, Search, ShieldCheck, SlidersHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { usePlanBilling } from "@/hooks/usePlanBilling";
import { correctionBlockReason } from "@/lib/pos/saleCorrection";
import { emptyPaymentFilters, localPaymentDate, paymentMatches, paymentTotals, readAllPaymentRows, type PaymentFilters, type PaymentRecord } from "@/lib/payments/paymentView";
import { ShiftSalesCard, type SaleAction } from "@/components/pos/ShiftSalesCard";
import { LockerPaymentDialog } from "@/components/lockers/LockerPaymentDialog";
import { LockerRentalDialog } from "@/components/lockers/LockerRentalDialog";
import type { LockerRental } from "@/lib/lockers/rentals";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ListSkeleton, StatsSkeleton } from "@/components/skeletons/Skeletons";

export default function Payments() {
  const { t, i18n } = useTranslation();
  const { tenant, canManageAccounting } = useAuth();
  const billing = usePlanBilling();
  const canManage = canManageAccounting && !billing.isLoading && !billing.isError && billing.data?.read_only === false;
  const qc = useQueryClient();
  const [filters, setFilters] = useState<PaymentFilters>(emptyPaymentFilters);
  const [advanced, setAdvanced] = useState(false);
  const [period, setPeriod] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [saleAction, setSaleAction] = useState<SaleAction | null>(null);
  const [paymentRental, setPaymentRental] = useState<LockerRental | null>(null);
  const [editRental, setEditRental] = useState<LockerRental | null>(null);
  const [chargeAction, setChargeAction] = useState<{ id: string; name: string; kind: string; remove: boolean; qty: number; price: number } | null>(null);
  const [reason, setReason] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [entryRecord, setEntryRecord] = useState<PaymentRecord | null>(null);

  const query = useQuery({
    queryKey: ["payments", tenant?.id],
    enabled: Boolean(tenant),
    queryFn: async () => {
      if (!tenant) throw new Error("permission_denied");
      const [sales, charges, visits, rentals, customers, lockers] = await Promise.all([
        readAllPaymentRows((start, end) => supabase.from("sales").select("id, customer_id, total, status, payment_method, created_at, customers(full_name, member_code), cashbox_sessions(status), visit_charges(id), locker_rentals(id), sale_items(kind, membership_id, products(name), packages(name), memberships(entries_used))").eq("tenant_id", tenant.id).order("created_at", { ascending: false }).order("id").range(start, end)),
        readAllPaymentRows((start, end) => supabase.from("visit_charges").select("*, visits(customer_id, customers(full_name, member_code))").eq("tenant_id", tenant.id).is("settled_sale_id", null).order("created_at", { ascending: false }).order("id").range(start, end)),
        readAllPaymentRows((start, end) => supabase.from("visits").select("id, customer_id, entry_time, exit_time, customers(full_name, member_code)").eq("tenant_id", tenant.id).eq("payment_due", true).order("entry_time", { ascending: false }).order("id").range(start, end)),
        readAllPaymentRows((start, end) => supabase.from("locker_rentals").select("*, customers(id, full_name, member_code, phone), lockers(id, code, zone)").eq("tenant_id", tenant.id).eq("payment_status", "due").is("settled_sale_id", null).gt("price", 0).neq("status", "cancelled").order("created_at", { ascending: false }).order("id").range(start, end)),
        readAllPaymentRows((start, end) => supabase.from("customers").select("id, full_name, member_code").eq("tenant_id", tenant.id).order("full_name").order("id").range(start, end)),
        readAllPaymentRows((start, end) => supabase.from("lockers").select("*").eq("tenant_id", tenant.id).order("id").range(start, end)),
      ]);
      return { sales, charges, visits, rentals, customers, lockers };
    },
    refetchInterval: 30_000,
  });
  const refresh = () => {
    for (const key of ["payments", "sales", "customer-full", "customer-deletion-preview", "visit-charges", "visits", "locker-rentals", "customer-locker-rentals", "dashboard"]) qc.invalidateQueries({ queryKey: [key] });
  };
  useEffect(() => {
    if (!tenant?.id) return;
    const channel = supabase.channel(`payments-${Math.random().toString(36).slice(2)}`);
    for (const table of ["sales", "visit_charges", "visits", "locker_rentals"]) {
      for (const event of ["INSERT", "UPDATE"] as const) channel.on("postgres_changes", { event, schema: "public", table, filter: `tenant_id=eq.${tenant.id}` }, () => qc.invalidateQueries({ queryKey: ["payments", tenant.id] }));
    }
    channel.subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [tenant?.id, qc]);

  const rows = useMemo(() => {
    if (!query.data) return [];
    const customerFields = (id: string | null, c?: { full_name: string; member_code: string } | null) => ({ customerId: id, customerName: c?.full_name ?? t("memberships.walkIn"), memberCode: c?.member_code ?? "" });
    const records: PaymentRecord[] = query.data.sales.map((s) => ({
      id: `sale-${s.id}`, source: "sale", sourceId: s.id, ...customerFields(s.customer_id, s.customers), createdAt: s.created_at, amount: s.total,
      status: s.status === "voided" ? "voided" : "paid", method: s.payment_method,
      categories: Array.from(new Set(s.sale_items.map((i) => i.kind))),
      description: s.sale_items.map((i) => i.products?.name ?? i.packages?.name ?? t(`paymentsPage.kind_${i.kind}`)).join(", ") || t("paymentsPage.payment"),
    }));
    for (const c of query.data.charges) records.push({ id: `charge-${c.id}`, source: "charge", sourceId: c.id, ...customerFields(c.visits?.customer_id ?? null, c.visits?.customers), createdAt: c.created_at, amount: c.line_total, status: "unpaid", method: null, categories: [c.kind === "package" ? "membership" : "product"], description: c.name });
    for (const v of query.data.visits) records.push({ id: `entry-${v.id}`, source: "entry", sourceId: v.id, ...customerFields(v.customer_id, v.customers), createdAt: v.entry_time, amount: null, status: "unpaid", method: null, categories: ["entry"], description: t("paymentsPage.kind_entry") });
    for (const r of query.data.rentals) records.push({ id: `locker-${r.id}`, source: "locker", sourceId: r.id, ...customerFields(r.customer_id, r.customers), createdAt: r.created_at, amount: r.price, status: "unpaid", method: null, categories: ["locker"], description: `${t("paymentsPage.kind_locker")} · ${r.lockers?.code ?? "—"}` });
    return records;
  }, [query.data, t]);
  const filtered = useMemo(() => rows.filter((r) => paymentMatches(r, filters)).sort((a, b) => sort === "amount" ? (b.amount ?? -1) - (a.amount ?? -1) : (sort === "oldest" ? 1 : -1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())), [rows, filters, sort]);
  const totals = paymentTotals(filtered);
  const countByStatus = (status: string) => rows.filter((r) => paymentMatches(r, { ...filters, status })).length;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const shown = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const updateFilter = (key: keyof PaymentFilters, value: string) => { setFilters((f) => ({ ...f, [key]: value })); setPage(0); };
  const reset = () => { setFilters(emptyPaymentFilters); setPeriod("all"); setPage(0); };
  const changePeriod = (value: string) => {
    setPeriod(value); setPage(0);
    if (value === "custom") { setAdvanced(true); return; }
    const today = new Date(); const start = new Date(today);
    if (value === "week") start.setDate(start.getDate() - 6);
    if (value === "month") start.setDate(1);
    setFilters((f) => ({ ...f, from: value === "all" ? "" : localPaymentDate(start), to: value === "all" ? "" : localPaymentDate(today) }));
  };
  const chargeMutation = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!chargeAction || !canManage) throw new Error("permission_denied");
      const { error } = await supabase.rpc("manage_unpaid_visit_charge", { _charge_id: chargeAction.id, _reason: reason.trim(), _delete: chargeAction.remove, _qty: quantity, _unit_price: unitPrice });
      if (error) throw error;
    },
    onSuccess: () => { setChargeAction(null); refresh(); toast.success(t("paymentsPage.updated")); },
    onError: (error: Error) => {
      const code = ["charge_already_settled", "charge_not_found", "permission_denied", "invalid_sale_item", "correction_reason_required"].find((c) => error.message.includes(c));
      toast.error(code ? t(`paymentsPage.errors.${code}`) : error.message);
    },
  });
  const openCharge = (id: string, remove: boolean) => {
    const charge = query.data?.charges.find((c) => c.id === id);
    if (!charge) return;
    setReason(""); setQuantity(charge.qty); setUnitPrice(charge.unit_price);
    setChargeAction({ id, name: charge.name, kind: charge.kind, remove, qty: charge.qty, price: charge.unit_price });
  };
  const money = (amount: number) => `${amount.toLocaleString(i18n.language)} ؋`;
  const actions = (record: PaymentRecord) => {
    const sale = record.source === "sale" ? query.data?.sales.find((s) => s.id === record.sourceId) : null;
    const rental = record.source === "locker" ? query.data?.rentals.find((r) => r.id === record.sourceId) : null;
    const block = sale ? correctionBlockReason(sale) : null;
    return <div className="flex max-w-72 flex-col items-end gap-1"><div className="flex flex-wrap items-center justify-end gap-1">
      {sale && <><Button variant="ghost" size="icon" title={t("pos.correction.details")} aria-label={t("pos.correction.details")} onClick={() => setSaleAction({ sale, mode: "view", key: Date.now() })}><Eye className="h-4 w-4" /></Button>
        {canManage && sale.status === "completed" && <><Button variant="ghost" size="icon" disabled={Boolean(block)} title={block ? t(`pos.correction.errors.${block}`) : t("common.edit")} aria-label={t("common.edit")} onClick={() => setSaleAction({ sale, mode: "edit", key: Date.now() })}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" disabled={Boolean(block)} title={block ? t(`pos.correction.errors.${block}`) : t("pos.void")} aria-label={t("pos.void")} onClick={() => setSaleAction({ sale, mode: "void", key: Date.now() })}><Trash2 className="h-4 w-4" /></Button></>}
      </>}
      {record.source === "charge" && canManage && <><Button variant="ghost" size="icon" title={t("common.edit")} aria-label={t("common.edit")} onClick={() => openCharge(record.sourceId, false)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => openCharge(record.sourceId, true)}><Trash2 className="h-4 w-4" /></Button></>}
      {rental && canManage && <><Button size="sm" variant="outline" onClick={() => setPaymentRental(rental as LockerRental)}>{t("paymentsPage.collect")}</Button>{rental.status === "active" && <Button variant="ghost" size="icon" title={t("common.edit")} aria-label={t("common.edit")} onClick={() => setEditRental(rental as LockerRental)}><Pencil className="h-4 w-4" /></Button>}</>}
      {(record.source === "entry" || record.source === "charge") && <Button size="icon" variant="ghost" title={t("paymentsPage.visitDetails")} aria-label={t("paymentsPage.visitDetails")} onClick={() => setEntryRecord(record)}><Eye className="h-4 w-4" /></Button>}
    </div>{sale && block && <p className="text-end text-xs text-muted-foreground">{t(`pos.correction.errors.${block}`)}</p>}</div>;
  };
  const customerLink = (record: PaymentRecord) => record.customerId ? <Link className="font-medium hover:text-primary hover:underline" to={`/app/customers/${record.customerId}`}>{record.customerName}</Link> : <span className="font-medium">{record.customerName}</span>;
  const statusBadge = (record: PaymentRecord) => <Badge variant={record.status === "paid" ? "default" : "secondary"} className={record.status === "unpaid" ? "border border-destructive/20 bg-destructive/10 text-destructive" : ""}>{t(`paymentsPage.${record.status}`)}</Badge>;
  return <div dir={i18n.dir()} className="min-w-0 space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
      <div><div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground"><Receipt className="h-4 w-4" />{t("sidebar.finance")}</div><h1 className="text-3xl font-semibold">{t("paymentsPage.title")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("paymentsPage.subtitle")}</p></div>
      <div className="flex items-center gap-2"><Button variant="outline" size="icon" disabled={query.isFetching} onClick={refresh} title={t("paymentsPage.refresh")} aria-label={t("paymentsPage.refresh")}><RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} /></Button>{canManage && <Button asChild><Link to="/app/pos"><Plus className="me-2 h-4 w-4" />{t("paymentsPage.newSale")}</Link></Button>}</div>
    </header>
    {query.isLoading ? <StatsSkeleton /> : <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {[{ label: "received", value: money(totals.paid), icon: ArrowDownLeft }, { label: "outstanding", value: money(totals.unpaid), icon: ArrowUpRight }, { label: "voidedTotal", value: money(totals.voided), icon: ShieldCheck }, { label: "records", value: filtered.length.toLocaleString(i18n.language), icon: Receipt }].map((item) => <Card key={item.label}><CardContent className="p-4"><div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>{t(`paymentsPage.${item.label}`)}</span><item.icon className="h-4 w-4 text-primary" /></div><p className="mt-3 break-words text-xl font-semibold tabular-nums"><bdi>{item.value}</bdi></p></CardContent></Card>)}
    </div>}
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><Tabs value={filters.status} onValueChange={(v) => updateFilter("status", v)}><TabsList className="h-auto flex-wrap justify-start">{["all", "paid", "unpaid", "voided"].map((status) => <TabsTrigger key={status} value={status} className="gap-2">{t(`paymentsPage.${status}`)}<span className="text-xs tabular-nums opacity-70">{countByStatus(status)}</span></TabsTrigger>)}</TabsList></Tabs><div className="flex gap-1"><Button variant={advanced ? "secondary" : "outline"} size="icon" onClick={() => setAdvanced(!advanced)} aria-label={t("paymentsPage.moreFilters")} title={t("paymentsPage.moreFilters")}><SlidersHorizontal className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={reset} title={t("paymentsPage.reset")} aria-label={t("paymentsPage.reset")}><FilterX className="h-4 w-4" /></Button></div></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative"><Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label={t("paymentsPage.search")} className="ps-9" placeholder={t("paymentsPage.search")} value={filters.search} onChange={(e) => updateFilter("search", e.target.value)} /></div>
        <Select value={filters.customerId} onValueChange={(v) => updateFilter("customerId", v)}><SelectTrigger aria-label={t("pos.customer")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{t("paymentsPage.allCustomers")}</SelectItem>{query.data?.customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name} · <bdi>{c.member_code}</bdi></SelectItem>)}</SelectContent></Select>
        <Select value={period} onValueChange={changePeriod}><SelectTrigger aria-label={t("paymentsPage.period")}><SelectValue /></SelectTrigger><SelectContent>{["all", "today", "week", "month", "custom"].map((p) => <SelectItem key={p} value={p}>{t(`paymentsPage.period_${p}`)}</SelectItem>)}</SelectContent></Select>
        <Select value={sort} onValueChange={(v) => { setSort(v); setPage(0); }}><SelectTrigger aria-label={t("paymentsPage.sort")}><SelectValue /></SelectTrigger><SelectContent>{["newest", "oldest", "amount"].map((v) => <SelectItem key={v} value={v}>{t(`paymentsPage.sort_${v}`)}</SelectItem>)}</SelectContent></Select>
      </div>
      {advanced && <div className="grid gap-3 border-y py-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {(["from", "to", "startTime", "endTime"] as const).map((key) => <div key={key} className="space-y-1.5"><Label htmlFor={`payment-${key}`}>{t(`paymentsPage.${key}`)}</Label><Input id={`payment-${key}`} type={key === "from" || key === "to" ? "date" : "time"} value={filters[key]} onChange={(e) => { updateFilter(key, e.target.value); if (key === "from" || key === "to") setPeriod("custom"); }} /></div>)}
        <div className="space-y-1.5"><Label>{t("pos.payment")}</Label><Select value={filters.method} onValueChange={(v) => updateFilter("method", v)}><SelectTrigger aria-label={t("pos.payment")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{t("paymentsPage.allMethods")}</SelectItem>{["cash", "card", "other"].map((m) => <SelectItem key={m} value={m}>{t(`lockers.method_${m}`)}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1.5"><Label>{t("paymentsPage.category")}</Label><Select value={filters.category} onValueChange={(v) => updateFilter("category", v)}><SelectTrigger aria-label={t("paymentsPage.category")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{t("paymentsPage.allCategories")}</SelectItem>{["product", "membership", "entry", "locker"].map((k) => <SelectItem key={k} value={k}>{t(`paymentsPage.kind_${k}`)}</SelectItem>)}</SelectContent></Select></div>
      </div>}
    </section>
    {!canManageAccounting && <Alert><ShieldCheck className="h-4 w-4" /><AlertTitle>{t("paymentsPage.viewOnly")}</AlertTitle><AlertDescription>{t("pos.correction.errors.permission_denied")}</AlertDescription></Alert>}
    {canManageAccounting && billing.data?.read_only && <Alert><ShieldCheck className="h-4 w-4" /><AlertTitle>{t("billing.expiredTitle")}</AlertTitle><AlertDescription>{t("billing.expiredReadOnly")}</AlertDescription></Alert>}
    {totals.unpriced > 0 && <Alert><CircleDollarSign className="h-4 w-4" /><AlertDescription>{t("paymentsPage.unpricedNotice", { count: totals.unpriced })}</AlertDescription></Alert>}
    {query.isError ? <Alert variant="destructive"><AlertTitle>{t("paymentsPage.loadError")}</AlertTitle><AlertDescription><Button variant="outline" className="mt-2" onClick={() => query.refetch()}>{t("errors.tryAgain")}</Button></AlertDescription></Alert> : query.isLoading ? <ListSkeleton rows={8} /> : filtered.length === 0 ? <div className="flex flex-col items-center border-y py-16 text-center"><Receipt className="mb-3 h-9 w-9 text-muted-foreground" /><h2 className="font-semibold">{t("paymentsPage.empty")}</h2><Button variant="ghost" className="mt-2" onClick={reset}>{t("paymentsPage.reset")}</Button></div> : <>
      <div className="hidden overflow-hidden rounded-lg border md:block"><Table><TableHeader><TableRow className="bg-muted/40"><TableHead>{t("paymentsPage.date")}</TableHead><TableHead>{t("pos.customer")}</TableHead><TableHead>{t("paymentsPage.details")}</TableHead><TableHead>{t("common.status")}</TableHead><TableHead>{t("pos.payment")}</TableHead><TableHead className="text-end">{t("paymentsPage.amount")}</TableHead><TableHead className="text-end">{t("common.actions")}</TableHead></TableRow></TableHeader><TableBody>{shown.map((record) => <TableRow key={record.id}><TableCell className="whitespace-nowrap"><p><bdi>{appDate(new Date(record.createdAt), i18n.language)}</bdi></p><p className="text-xs text-muted-foreground"><bdi>{new Date(record.createdAt).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" })}</bdi></p></TableCell><TableCell>{customerLink(record)}<p className="text-xs text-muted-foreground"><bdi>{record.memberCode}</bdi></p></TableCell><TableCell className="max-w-64"><p className="line-clamp-2 text-sm">{record.description}</p><p className="mt-1 text-xs text-muted-foreground"><bdi>#{record.sourceId.slice(0, 8)}</bdi></p></TableCell><TableCell>{statusBadge(record)}</TableCell><TableCell>{record.method ? t(`lockers.method_${record.method}`) : "—"}</TableCell><TableCell className={`whitespace-nowrap text-end font-semibold ${record.status === "voided" ? "text-muted-foreground line-through" : ""}`}><bdi>{record.amount === null ? t("paymentsPage.atCheckout") : money(record.amount)}</bdi></TableCell><TableCell>{actions(record)}</TableCell></TableRow>)}</TableBody></Table></div>
      <ul className="divide-y rounded-lg border md:hidden">{shown.map((record) => <li key={record.id} className="space-y-3 p-4"><div className="flex items-start justify-between gap-3"><div>{customerLink(record)}<p className="mt-1 text-xs text-muted-foreground"><bdi>{record.memberCode}</bdi> · <bdi>{appDateTime(new Date(record.createdAt), i18n.language, { dateStyle: "short", timeStyle: "short" })}</bdi></p></div>{statusBadge(record)}</div><p className="text-sm text-muted-foreground">{record.description}</p><div className="flex flex-wrap items-center justify-between gap-2"><bdi className={`font-semibold ${record.status === "voided" ? "text-muted-foreground line-through" : ""}`}>{record.amount === null ? t("paymentsPage.atCheckout") : money(record.amount)}</bdi>{actions(record)}</div></li>)}</ul>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><p className="text-xs text-muted-foreground">{t("paymentsPage.showing", { from: currentPage * pageSize + 1, to: Math.min((currentPage + 1) * pageSize, filtered.length), count: filtered.length })}</p><div className="flex items-center gap-2"><Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(0); }}><SelectTrigger className="w-20" aria-label={t("paymentsPage.pageSize")}><SelectValue /></SelectTrigger><SelectContent>{[25, 50, 100].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent></Select><Button variant="outline" size="icon" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} title={t("paymentsPage.previous")} aria-label={t("paymentsPage.previous")}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></Button><span className="min-w-12 text-center text-sm"><bdi>{currentPage + 1} / {pages}</bdi></span><Button variant="outline" size="icon" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)} title={t("paymentsPage.next")} aria-label={t("paymentsPage.next")}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></Button></div></footer>
    </>}
    <p className="flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0" />{t("paymentsPage.auditNotice")}</p>
    <ShiftSalesCard sales={[]} action={saleAction} hideList canManage={canManage} onChanged={refresh} />
    <LockerPaymentDialog open={Boolean(paymentRental)} onOpenChange={(open) => { if (!open) { setPaymentRental(null); refresh(); } }} rental={paymentRental} />
    <LockerRentalDialog open={Boolean(editRental)} onOpenChange={(open) => { if (!open) { setEditRental(null); refresh(); } }} rental={editRental} lockers={query.data?.lockers ?? []} rates={{ day: tenant?.locker_rental_price ?? 0, week: tenant?.locker_price_week ?? 0, month: tenant?.locker_price_month ?? 0 }} />
    <Dialog open={Boolean(chargeAction)} onOpenChange={(open) => { if (!open && !chargeMutation.isPending) setChargeAction(null); }}><DialogContent><DialogHeader><DialogTitle>{t(chargeAction?.remove ? "paymentsPage.removeCharge" : "paymentsPage.editCharge")}</DialogTitle><DialogDescription>{chargeAction?.name} · {t("paymentsPage.chargeNotice")}</DialogDescription></DialogHeader>{!chargeAction?.remove && <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label htmlFor="payment-qty">{t("pos.correction.quantity")}</Label><Input id="payment-qty" type="number" min={1} step={1} disabled={chargeAction?.kind === "package"} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} /></div><div className="space-y-1"><Label htmlFor="payment-price">{t("pos.correction.unitPrice")}</Label><Input id="payment-price" type="number" min={0} step={1} value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} /></div></div>}<div className="space-y-1"><Label htmlFor="payment-reason">{t("pos.correction.reason")}</Label><Textarea id="payment-reason" value={reason} onChange={(e) => setReason(e.target.value)} /></div><DialogFooter><Button variant="outline" disabled={chargeMutation.isPending} onClick={() => setChargeAction(null)}>{t("common.cancel")}</Button><Button variant={chargeAction?.remove ? "destructive" : "default"} disabled={!canManage || chargeMutation.isPending || reason.trim().length < 3 || (!chargeAction?.remove && (!Number.isInteger(quantity) || quantity < 1 || !Number.isInteger(unitPrice) || unitPrice < 0))} onClick={() => chargeMutation.mutate()}>{chargeMutation.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" />}{t(chargeAction?.remove ? "common.delete" : "common.save")}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(entryRecord)} onOpenChange={(open) => { if (!open) setEntryRecord(null); }}><DialogContent><DialogHeader><DialogTitle>{entryRecord?.description}</DialogTitle><DialogDescription>{entryRecord?.customerName} · <bdi>{entryRecord?.memberCode}</bdi></DialogDescription></DialogHeader><p className="text-sm text-muted-foreground">{t("paymentsPage.entryNotice")}</p><DialogFooter><Button variant="outline" onClick={() => setEntryRecord(null)}>{t("common.cancel")}</Button><Button asChild><Link to="/app/visits">{t("paymentsPage.manageVisit")}</Link></Button></DialogFooter></DialogContent></Dialog>
  </div>;
}