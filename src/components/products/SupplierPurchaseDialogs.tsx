import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { lineTotal, paymentError, purchaseError, purchaseTotal, supplierDue, supplierErrorKey, type PurchaseLine } from "@/lib/suppliers/purchase";

export type SupplierRow = { id: string; name: string; due: number };
const methods = ["cash", "card", "bank", "other"] as const;
const today = () => new Date().toISOString().slice(0, 10);
const newLine = (): PurchaseLine => ({ product_id: "", qty: "1", unit_cost: "" });

function useMoney() {
  const { i18n } = useTranslation();
  return (n: number) => <bdi>{Number(n ?? 0).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
}
function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  ["supplier-balances", "supplier-history", "products", "stock-movements", "money-movements", "money-accounts"].forEach(k => qc.invalidateQueries({ queryKey: [k] }));
}

function MethodSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation(); const tr = (k: string) => t(`supplierFlow.${k}`);
  return <Select value={value} onValueChange={onChange}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{methods.map(m => <SelectItem key={m} value={m}>{tr(`m_${m}`)}</SelectItem>)}</SelectContent></Select>;
}

export function PurchaseDialog({ supplier, onClose }: { supplier: SupplierRow | null; onClose: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`supplierFlow.${k}`); const money = useMoney(); const qc = useQueryClient();
  const [lines, setLines] = useState<PurchaseLine[]>([newLine()]); const [paid, setPaid] = useState("0"); const [method, setMethod] = useState("cash");
  const [on, setOn] = useState(today()); const [reference, setReference] = useState(""); const [note, setNote] = useState(""); const [rid, setRid] = useState(crypto.randomUUID());
  useEffect(() => { if (supplier) { setLines([newLine()]); setPaid("0"); setMethod("cash"); setOn(today()); setReference(""); setNote(""); setRid(crypto.randomUUID()); } }, [supplier]);
  const products = useQuery({ queryKey: ["products", "for-purchase"], enabled: !!supplier, queryFn: async () => {
    const { data, error } = await supabase.from("products").select("id,name,cost,stock_qty").order("name"); if (error) throw error; return data ?? [];
  } });
  const total = purchaseTotal(lines); const err = purchaseError(lines, Number(paid || 0));
  const set = (i: number, patch: Partial<PurchaseLine>) => setLines(ls => ls.map((l, j) => j === i ? { ...l, ...patch } : l));
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("create_supplier_purchase", { _supplier: supplier!.id, _items: lines.map(l => ({ product_id: l.product_id, qty: Number(l.qty), unit_cost: Number(l.unit_cost) })), _paid: Number(paid || 0), _method: method, _on: on, _reference: reference, _note: note, _request_id: rid });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(tr("saved")); invalidateAll(qc); onClose(); },
    onError: e => toast.error(tr(supplierErrorKey(e))),
  });
  return <Dialog open={!!supplier} onOpenChange={o => !o && onClose()}><DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" dir={i18n.dir()}>
    <DialogHeader><DialogTitle>{tr("newPurchase")} — {supplier?.name}</DialogTitle><DialogDescription>{tr("cashNote")}</DialogDescription></DialogHeader>
    <div className="space-y-2">
      {lines.map((l, i) => { const chosen = new Set(lines.filter((_, j) => j !== i).map(x => x.product_id)); return <div key={i} className="grid grid-cols-12 gap-2 items-end">
        <div className="col-span-12 sm:col-span-5 space-y-1">{i === 0 && <Label>{tr("product")}</Label>}
          <Select value={l.product_id} onValueChange={v => { const p = products.data?.find(x => x.id === v); set(i, { product_id: v, unit_cost: l.unit_cost || String(p?.cost ?? "") }); }}><SelectTrigger aria-label={tr("product")}><SelectValue placeholder={tr("product")} /></SelectTrigger>
            <SelectContent>{(products.data ?? []).filter(p => !chosen.has(p.id)).map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="col-span-4 sm:col-span-2 space-y-1">{i === 0 && <Label>{t("products.receive.qty", "Qty")}</Label>}<Input inputMode="decimal" type="number" min="0" value={l.qty} onChange={e => set(i, { qty: e.target.value })} /></div>
        <div className="col-span-4 sm:col-span-2 space-y-1">{i === 0 && <Label>{tr("unitCost")}</Label>}<Input inputMode="decimal" type="number" min="0" value={l.unit_cost} onChange={e => set(i, { unit_cost: e.target.value })} /></div>
        <div className="col-span-3 sm:col-span-2 text-sm font-medium pb-2">{money(lineTotal(l))}</div>
        <div className="col-span-1"><Button variant="ghost" size="icon" aria-label={tr("remove")} disabled={lines.length === 1} onClick={() => setLines(ls => ls.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button></div>
      </div>; })}
      <Button variant="outline" size="sm" onClick={() => setLines(ls => [...ls, newLine()])}><Plus className="h-4 w-4" />{tr("addItem")}</Button>
    </div>
    <div className="grid sm:grid-cols-2 gap-3 border-t pt-4">
      <div className="space-y-1"><Label>{tr("paidNow")}</Label><div className="flex gap-2"><Input type="number" min="0" value={paid} onChange={e => setPaid(e.target.value)} /><Button variant="outline" onClick={() => setPaid(String(total))}>{tr("payAll")}</Button></div></div>
      <div className="space-y-1"><Label>{tr("method")}</Label><MethodSelect value={method} onChange={setMethod} /></div>
      <div className="space-y-1"><Label>{tr("date")}</Label><Input type="date" value={on} onChange={e => setOn(e.target.value)} /></div>
      <div className="space-y-1"><Label>{tr("reference")}</Label><Input value={reference} onChange={e => setReference(e.target.value)} /></div>
      <div className="space-y-1 sm:col-span-2"><Label>{tr("note")}</Label><Input value={note} onChange={e => setNote(e.target.value)} /></div>
    </div>
    <div className="rounded-lg bg-muted p-3 text-sm space-y-1"><div className="flex justify-between"><span>{tr("purchaseTotal")}</span><strong>{money(total)}</strong></div><div className="flex justify-between"><span>{tr("paidNow")}</span><span>{money(Number(paid || 0))}</span></div><div className="flex justify-between"><span>{tr("remainingAfter")}</span><strong>{money(supplierDue(total, Number(paid || 0)))}</strong></div></div>
    {err && lines.some(l => l.product_id) && <p role="alert" className="text-sm text-destructive">{tr(err)}</p>}
    <DialogFooter><Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button><Button disabled={!!err || save.isPending} onClick={() => save.mutate()}>{tr("save")}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

export function PayDialog({ supplier, onClose }: { supplier: SupplierRow | null; onClose: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`supplierFlow.${k}`); const money = useMoney(); const qc = useQueryClient();
  const [amount, setAmount] = useState(""); const [method, setMethod] = useState("cash"); const [on, setOn] = useState(today()); const [note, setNote] = useState(""); const [rid, setRid] = useState(crypto.randomUUID());
  useEffect(() => { if (supplier) { setAmount(String(supplier.due)); setMethod("cash"); setOn(today()); setNote(""); setRid(crypto.randomUUID()); } }, [supplier]);
  const err = supplier ? paymentError(Number(amount), supplier.due) : null;
  const save = useMutation({
    mutationFn: async () => { const { error } = await (supabase.rpc as any)("pay_supplier", { _supplier: supplier!.id, _purchase: null, _amount: Number(amount), _method: method, _on: on, _note: note, _request_id: rid }); if (error) throw error; },
    onSuccess: () => { toast.success(tr("saved")); invalidateAll(qc); onClose(); }, onError: e => toast.error(tr(supplierErrorKey(e))),
  });
  return <Dialog open={!!supplier} onOpenChange={o => !o && onClose()}><DialogContent className="max-w-md" dir={i18n.dir()}>
    <DialogHeader><DialogTitle>{tr("pay")} — {supplier?.name}</DialogTitle><DialogDescription>{tr("owedTo")}: {money(supplier?.due ?? 0)}</DialogDescription></DialogHeader>
    <div className="space-y-3">
      <div className="space-y-1"><Label>{t("moneyAccounts.amount")}</Label><Input type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} /></div>
      <div className="space-y-1"><Label>{tr("method")}</Label><MethodSelect value={method} onChange={setMethod} /></div>
      <div className="space-y-1"><Label>{tr("date")}</Label><Input type="date" value={on} onChange={e => setOn(e.target.value)} /></div>
      <div className="space-y-1"><Label>{tr("note")}</Label><Input value={note} onChange={e => setNote(e.target.value)} /></div>
      <p className="text-xs text-muted-foreground">{tr("cashNote")}</p>
      {err && amount !== "" && <p role="alert" className="text-sm text-destructive">{tr(err)}</p>}
    </div>
    <DialogFooter><Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button><Button disabled={!!err || save.isPending} onClick={() => save.mutate()}>{tr("savePay")}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

export function HistoryDialog({ supplier, onClose }: { supplier: SupplierRow | null; onClose: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`supplierFlow.${k}`); const money = useMoney();
  const q = useQuery({ queryKey: ["supplier-history", supplier?.id], enabled: !!supplier, queryFn: async () => {
    const [p, pay] = await Promise.all([
      (supabase as any).from("supplier_purchases").select("id,purchased_on,reference,total,supplier_purchase_items(qty,unit_cost,line_total,products(name))").eq("supplier_id", supplier!.id).order("purchased_on", { ascending: false }).limit(100),
      (supabase as any).from("supplier_payments").select("id,paid_on,amount,payment_method,note").eq("supplier_id", supplier!.id).order("paid_on", { ascending: false }).limit(100),
    ]);
    if (p.error) throw p.error; if (pay.error) throw pay.error; return { purchases: p.data as any[], payments: pay.data as any[] };
  } });
  return <Dialog open={!!supplier} onOpenChange={o => !o && onClose()}><DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" dir={i18n.dir()}>
    <DialogHeader><DialogTitle>{tr("history")} — {supplier?.name}</DialogTitle><DialogDescription>{tr("due")}: {money(supplier?.due ?? 0)}</DialogDescription></DialogHeader>
    {q.isPending ? <Skeleton className="h-40" /> : q.isError ? <p className="text-destructive">{tr("failed")}</p> : <div className="space-y-5">
      <section><h3 className="font-semibold mb-2">{tr("purchases")}</h3>{!q.data.purchases.length ? <p className="text-sm text-muted-foreground">{tr("noHistory")}</p> :
        <Table><TableHeader><TableRow><TableHead>{tr("date")}</TableHead><TableHead>{tr("reference")}</TableHead><TableHead>{tr("items")}</TableHead><TableHead>{tr("purchaseTotal")}</TableHead></TableRow></TableHeader>
          <TableBody>{q.data.purchases.map(p => <TableRow key={p.id}><TableCell><bdi>{p.purchased_on}</bdi></TableCell><TableCell>{p.reference ?? "—"}</TableCell>
            <TableCell className="text-sm">{p.supplier_purchase_items.map((i: any, n: number) => <div key={n}>{i.products?.name} × <bdi>{Number(i.qty)}</bdi> @ <bdi>{Number(i.unit_cost)}</bdi></div>)}</TableCell><TableCell>{money(p.total)}</TableCell></TableRow>)}</TableBody></Table>}</section>
      <section><h3 className="font-semibold mb-2">{tr("payments")}</h3>{!q.data.payments.length ? <p className="text-sm text-muted-foreground">{tr("noHistory")}</p> :
        <Table><TableHeader><TableRow><TableHead>{tr("date")}</TableHead><TableHead>{tr("method")}</TableHead><TableHead>{tr("note")}</TableHead><TableHead>{tr("paid")}</TableHead></TableRow></TableHeader>
          <TableBody>{q.data.payments.map(p => <TableRow key={p.id}><TableCell><bdi>{p.paid_on}</bdi></TableCell><TableCell>{tr(`m_${p.payment_method}`)}</TableCell><TableCell>{p.note ?? "—"}</TableCell><TableCell>{money(p.amount)}</TableCell></TableRow>)}</TableBody></Table>}</section>
    </div>}
  </DialogContent></Dialog>;
}
