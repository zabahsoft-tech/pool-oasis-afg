import { appDateTime, appDate } from '@/lib/dates/calendar';
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, HandCoins, RefreshCw, ShoppingCart, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { PurchaseDialog, PayDialog, invalidateSupplierPurchase } from "@/components/products/SupplierPurchaseDialogs";

const PAGE_SIZE = 25;
export default function SupplierHistory() {
  const { id } = useParams();
  const { tenant } = useAuth();
  const { t, i18n } = useTranslation();
  const tr = (key: string) => t(`supplierFlow.${key}`);
  const qc = useQueryClient();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [product, setProduct] = useState("all");
  const [purchasePage, setPurchasePage] = useState(0);
  const [paymentPage, setPaymentPage] = useState(0);
  const [buy, setBuy] = useState(false);
  const [pay, setPay] = useState(false);
  const invalidDates = !!from && !!to && from > to;
  const enabled = !!id && !!tenant;
  const money = (n: number | string) => <bdi>{Number(n ?? 0).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  const number = (n: number | string) => <bdi>{Number(n).toLocaleString(i18n.language)}</bdi>;
  const resetPages = () => { setPurchasePage(0); setPaymentPage(0); };
  const supplier = useQuery({ queryKey: ["suppliers", tenant?.id, id], enabled, queryFn: async () => {
    const { data, error } = await supabase.from("suppliers").select("*").eq("tenant_id", tenant?.id ?? "").eq("id", id ?? "").maybeSingle();
    if (error) throw error; return data;
  } });
  const balances = useQuery({ queryKey: ["supplier-balances", tenant?.id], enabled, queryFn: async () => {
    const { data, error } = await (supabase.rpc as any)("supplier_balances");
    if (error) throw error; return (data ?? []) as { supplier_id: string; qty: number; total: number; paid: number; due: number }[];
  } });
  const balance = balances.data?.find(b => b.supplier_id === id);
  // Page catalog reads too: Supabase otherwise silently truncates to 1,000 products.
  const products = useQuery({ queryKey: ["supplier-history", "products", tenant?.id], enabled, queryFn: async () => {
    const result: { id: string; name: string }[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("products").select("id,name").eq("tenant_id", tenant?.id ?? "").order("id").range(offset, offset + 499);
      if (error) throw error; result.push(...(data ?? [])); if ((data?.length ?? 0) < 500) break;
    }
    return result.sort((a, b) => a.name.localeCompare(b.name));
  } });
  const purchases = useQuery({ queryKey: ["supplier-history", "purchases", tenant?.id, id, from, to, product, purchasePage], enabled: enabled && !invalidDates, queryFn: async () => {
    // A separate matched alias filters invoices without hiding their other items.
    const projection = "*,supplier_purchase_items(id,product_id,qty,unit_cost,line_total,products(name,sku)),supplier_payments(id,paid_on,amount,payment_method)" + (product !== "all" ? ",matched:supplier_purchase_items!inner(product_id)" : "");
    let q = (supabase as any).from("supplier_purchases").select(projection, { count: "exact" }).eq("tenant_id", tenant?.id).eq("supplier_id", id);
    if (from) q = q.gte("purchased_on", from); if (to) q = q.lte("purchased_on", to);
    if (product !== "all") q = q.eq("matched.product_id", product);
    const { data, error, count } = await q.order("purchased_on", { ascending: false }).order("id").range(purchasePage * PAGE_SIZE, (purchasePage + 1) * PAGE_SIZE - 1);
    if (error) throw error; return { rows: (data ?? []) as any[], count: count ?? 0 };
  } });
  const payments = useQuery({ queryKey: ["supplier-history", "payments", tenant?.id, id, from, to, product, paymentPage], enabled: enabled && !invalidDates, queryFn: async () => {
    const relation = product === "all" ? "supplier_purchases(id,reference)" : "supplier_purchases!inner(id,reference,matched:supplier_purchase_items!inner(product_id))";
    let q = (supabase as any).from("supplier_payments").select(`*,money_accounts(name),${relation}`, { count: "exact" }).eq("tenant_id", tenant?.id).eq("supplier_id", id);
    if (from) q = q.gte("paid_on", from); if (to) q = q.lte("paid_on", to);
    if (product !== "all") q = q.eq("supplier_purchases.matched.product_id", product);
    const { data, error, count } = await q.order("paid_on", { ascending: false }).order("id").range(paymentPage * PAGE_SIZE, (paymentPage + 1) * PAGE_SIZE - 1);
    if (error) throw error; return { rows: (data ?? []) as any[], count: count ?? 0 };
  } });
  const recordedIds = [...(purchases.data?.rows ?? []), ...(payments.data?.rows ?? [])].map(r => r.created_by).filter(Boolean);
  const uniqueIds = [...new Set(recordedIds)].sort();
  const people = useQuery({ queryKey: ["supplier-history", "people", tenant?.id, uniqueIds], enabled: enabled && uniqueIds.length > 0, queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("id,full_name").eq("tenant_id", tenant?.id ?? "").in("id", uniqueIds); if (error) throw error; return data ?? [];
  } });
  const actor = (userId: string) => people.data?.find(p => p.id === userId)?.full_name ?? userId ?? "—";
  const row = supplier.data ? { id: supplier.data.id, name: supplier.data.name, due: Number(balance?.due ?? 0) } : null;
  const pager = (page: number, count: number, set: (n: number) => void) => <div className="flex justify-end items-center gap-3 py-3">
    <span className="text-sm text-muted-foreground">{tr("page")} {number(page + 1)} / {number(Math.max(1, Math.ceil(count / PAGE_SIZE)))}</span>
    <Button variant="outline" size="icon" aria-label={tr("previous")} disabled={page === 0} onClick={() => set(page - 1)}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></Button>
    <Button variant="outline" size="icon" aria-label={tr("next")} disabled={(page + 1) * PAGE_SIZE >= count} onClick={() => set(page + 1)}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></Button>
  </div>;
  const metadata = (r: any) => <dl className="grid gap-2 sm:grid-cols-3 text-xs text-muted-foreground mt-3">
    <div><dt>{tr("recordId")}</dt><dd className="break-all"><bdi>{r.id}</bdi></dd></div>
    <div><dt>{tr("recordedAt")}</dt><dd><bdi>{appDateTime(new Date(r.created_at), i18n.language)}</bdi></dd></div>
    <div><dt>{tr("recordedBy")}</dt><dd className="break-all"><bdi>{actor(r.created_by)}</bdi></dd></div>
  </dl>;
  return <div dir={i18n.dir()} className="space-y-6 min-w-0">
    <div className="flex flex-wrap justify-between items-start gap-3">
      <div><Button asChild variant="ghost" size="sm"><Link to="/app/products?tab=suppliers"><ArrowLeft className="h-4 w-4 rtl:rotate-180" />{tr("back")}</Link></Button><h1 className="text-2xl font-bold mt-2">{tr("historyTitle")}</h1>{supplier.isPending ? <Skeleton className="h-5 w-40 mt-2" /> : <p className="text-lg text-muted-foreground break-words">{supplier.data?.name}</p>}</div>
      <div className="flex gap-2 flex-wrap"><Button variant="outline" size="icon" aria-label={tr("refresh")} onClick={() => { invalidateSupplierPurchase(qc); qc.invalidateQueries({ queryKey: ["suppliers"] }); }}><RefreshCw className="h-4 w-4" /></Button><Button disabled={!row} onClick={() => setBuy(true)}><ShoppingCart className="h-4 w-4" />{tr("newPurchase")}</Button><Button variant="outline" disabled={!row || balances.isError || !balance || row.due <= 0} onClick={() => setPay(true)}><HandCoins className="h-4 w-4" />{tr("pay")}</Button></div>
    </div>
    {supplier.isError ? <p role="alert" className="text-destructive">{tr("failed")}</p> : !supplier.isPending && !supplier.data ? <p role="alert">{tr("supplier_not_found")}</p> : <>
      <section className="border-y py-4 space-y-4"><h2 className="font-semibold">{tr("allTime")}</h2>{balances.isPending ? <Skeleton className="h-16" /> : balances.isError ? <p role="alert" className="text-destructive">{tr("failed")}</p> : <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[["total", balance?.total], ["paid", balance?.paid], ["due", balance?.due], ["qty", balance?.qty]].map(([key, value]) => <div key={String(key)}><dt className="text-sm text-muted-foreground">{tr(String(key))}</dt><dd className="text-xl font-semibold mt-1">{key === "qty" ? number(Number(value ?? 0)) : money(Number(value ?? 0))}</dd></div>)}</dl>}
        <div className="text-sm flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">{[supplier.data?.contact_name, supplier.data?.phone, supplier.data?.email, supplier.data?.address].filter(Boolean).map((value, index) => <bdi className="break-words" key={index}>{value}</bdi>)}</div>{supplier.data?.notes && <p className="text-sm whitespace-pre-wrap">{supplier.data.notes}</p>}
      </section>
      <section className="flex flex-wrap gap-3 items-end">
        <div className="space-y-1"><Label htmlFor="supplier-from">{tr("fromDate")}</Label><Input id="supplier-from" type="date" value={from} onChange={e => { setFrom(e.target.value); resetPages(); }} /></div>
        <div className="space-y-1"><Label htmlFor="supplier-to">{tr("toDate")}</Label><Input id="supplier-to" type="date" value={to} onChange={e => { setTo(e.target.value); resetPages(); }} /></div>
        <div className="space-y-1 w-full sm:w-64"><Label>{tr("product")}</Label><Select value={product} onValueChange={v => { setProduct(v); resetPages(); }}><SelectTrigger aria-label={tr("product")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{tr("allProducts")}</SelectItem>{products.data?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
        <Button variant="ghost" disabled={!from && !to && product === "all"} onClick={() => { setFrom(""); setTo(""); setProduct("all"); resetPages(); }}><X className="h-4 w-4" />{tr("clearFilters")}</Button>
      </section>
      {products.isError && <p role="alert" className="text-destructive">{tr("failed")}</p>}
      {invalidDates ? <p role="alert" className="text-destructive">{tr("invalidDates")}</p> : <>
        <section><h2 className="text-lg font-semibold mb-3">{tr("purchases")} {number(purchases.data?.count ?? 0)}</h2>
          {purchases.isPending ? <Skeleton className="h-40" /> : purchases.isError ? <p role="alert" className="text-destructive">{tr("failed")}</p> : !purchases.data?.rows.length ? <p className="text-muted-foreground py-6">{tr("noResults")}</p> : <div className="divide-y border-y">{purchases.data.rows.map(p => <div key={p.id} className="py-4 space-y-3">
            <div className="flex flex-wrap gap-3 justify-between"><div><bdi className="font-semibold">{p.reference || p.id}</bdi><span className="ms-3 text-sm text-muted-foreground"><bdi>{appDate(p.purchased_on, i18n.language)}</bdi></span></div><strong>{money(p.total)}</strong></div>
            <Table><TableHeader><TableRow><TableHead>{tr("product")}</TableHead><TableHead>{t("products.receive.qty")}</TableHead><TableHead>{tr("unitCost")}</TableHead><TableHead>{tr("lineTotal")}</TableHead></TableRow></TableHeader><TableBody>{p.supplier_purchase_items.map((item: any) => <TableRow key={item.id}><TableCell><bdi>{item.products?.name ?? item.product_id}</bdi>{item.products?.sku && <span className="ms-2 text-muted-foreground text-xs"><bdi>{item.products.sku}</bdi></span>}</TableCell><TableCell>{number(item.qty)}</TableCell><TableCell>{money(item.unit_cost)}</TableCell><TableCell>{money(item.line_total)}</TableCell></TableRow>)}</TableBody></Table>
            <div className="text-sm"><span className="text-muted-foreground">{tr("linkedPaid")}: </span>{money((p.supplier_payments ?? []).reduce((sum: number, payment: any) => sum + Number(payment.amount), 0))}{p.supplier_payments?.map((payment: any) => <span key={payment.id} className="ms-3"><bdi>{appDate(payment.paid_on, i18n.language)}</bdi> · {tr(`m_${payment.payment_method}`)} · {money(payment.amount)}</span>)}</div>
            {p.note && <p className="text-sm whitespace-pre-wrap">{p.note}</p>}{metadata(p)}
          </div>)}</div>}{pager(purchasePage, purchases.data?.count ?? 0, setPurchasePage)}
        </section>
        <section><h2 className="text-lg font-semibold mb-3">{tr("payments")} {number(payments.data?.count ?? 0)}</h2>{product !== "all" && <p className="text-sm text-muted-foreground mb-3">{tr("productPayments")}</p>}
          {payments.isPending ? <Skeleton className="h-32" /> : payments.isError ? <p role="alert" className="text-destructive">{tr("failed")}</p> : !payments.data?.rows.length ? <p className="text-muted-foreground py-6">{tr("noResults")}</p> : <Table><TableHeader><TableRow>{["date", "reference", "method", "account", "paid"].map(key => <TableHead key={key}>{tr(key)}</TableHead>)}</TableRow></TableHeader><TableBody>{payments.data.rows.map(p => <TableRow key={p.id}><TableCell><bdi>{appDate(p.paid_on, i18n.language)}</bdi></TableCell><TableCell><p>{p.supplier_purchases?.reference || (p.purchase_id ? tr("purchasePayment") : tr("generalPayment"))}</p>{p.note && <p className="text-sm whitespace-pre-wrap text-muted-foreground">{p.note}</p>}{metadata(p)}</TableCell><TableCell>{tr(`m_${p.payment_method}`)}</TableCell><TableCell>{p.money_accounts?.name ?? "—"}</TableCell><TableCell>{money(p.amount)}</TableCell></TableRow>)}</TableBody></Table>}{pager(paymentPage, payments.data?.count ?? 0, setPaymentPage)}
        </section>
      </>}
    </>}
    <PurchaseDialog supplier={buy ? row : null} onClose={() => setBuy(false)} /><PayDialog supplier={pay ? row : null} onClose={() => setPay(false)} />
  </div>;
}
