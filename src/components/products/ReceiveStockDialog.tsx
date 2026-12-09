import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { purchaseError, lineTotal, supplierDue, supplierErrorKey, supplierPurchasePayload } from "@/lib/suppliers/purchase";
import { invalidateSupplierPurchase } from "@/components/products/SupplierPurchaseDialogs";

export function ReceiveStockDialog({
  product, open, onOpenChange,
}: { product: any | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const tr = (k: string) => t(`supplierFlow.${k}`);
  const qc = useQueryClient();
  const [qty, setQty] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [supplierId, setSupplierId] = useState<string>("none");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [paid, setPaid] = useState("0");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [requestId, setRequestId] = useState(crypto.randomUUID());
  const isPurchase = supplierId !== "none";
  const lines = [{ product_id: product?.id ?? "", qty, unit_cost: unitCost }];
  const total = lineTotal(lines[0]);
  const validation = isPurchase ? purchaseError(lines, Number(paid || 0)) :
    !Number.isFinite(Number(qty)) || Number(qty) <= 0 ? "badQty" :
    unitCost !== "" && (!Number.isFinite(Number(unitCost)) || Number(unitCost) < 0) ? "badCost" : null;
  const money = (n: number) => <bdi>{n.toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;

  useEffect(() => {
    if (open) {
      setQty(""); setUnitCost(product?.cost ?? ""); setSupplierId("none");
      setReference(""); setNote(""); setPaid("0"); setMethod("cash");
      setDate(new Date().toISOString().slice(0, 10)); setRequestId(crypto.randomUUID());
    }
  }, [open, product]);

  const { data: suppliers = [] } = useQuery({
    queryKey: ["suppliers", "active"],
    queryFn: async () => {
      const { data, error } = await supabase.from("suppliers")
        .select("id,name").eq("active", true).order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const run = useMutation({
    mutationFn: async () => {
      if (!product) return;
      if (validation) throw new Error("supplier_invalid");
      const { error } = isPurchase
        ? await (supabase.rpc as any)("create_supplier_purchase", supplierPurchasePayload(supplierId, lines, Number(paid || 0), method, date, reference, note, requestId))
        : await (supabase.rpc as any)("receive_stock", {
        _product_id: product.id,
        _qty: Number(qty),
        _unit_cost: unitCost === "" ? null : Number(unitCost),
        _supplier_id: supplierId === "none" ? null : supplierId,
        _reference: reference || null,
        _note: note || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("products.actions.receive"));
      invalidateSupplierPurchase(qc);
      onOpenChange(false);
    },
    onError: (e: unknown) => toast.error(tr(supplierErrorKey(e))),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" dir={i18n.dir()}>
        <DialogHeader>
          <DialogTitle>{t("products.receive.title")} — {product?.name}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1">
            <Label htmlFor="receive-qty">{t("products.receive.qty")}</Label>
            <Input id="receive-qty" type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="receive-cost">{t("products.receive.unitCost")} (؋)</Label>
            <Input id="receive-cost" type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t("products.receive.supplier")}</Label>
            <Select value={supplierId} onValueChange={setSupplierId}>
              <SelectTrigger aria-label={t("products.receive.supplier")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {suppliers.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isPurchase && <>
            <div className="space-y-1"><Label htmlFor="receive-paid">{tr("paidNow")}</Label><Input id="receive-paid" type="number" min="0" max={total} step="0.01" value={paid} onChange={e => setPaid(e.target.value)} /></div>
            {Number(paid) > 0 && <div className="space-y-1"><Label>{tr("method")}</Label><Select value={method} onValueChange={setMethod}><SelectTrigger aria-label={tr("method")}><SelectValue /></SelectTrigger><SelectContent>{["cash", "card", "bank", "other"].map(m => <SelectItem key={m} value={m}>{tr(`m_${m}`)}</SelectItem>)}</SelectContent></Select></div>}
            <div className="space-y-1"><Label htmlFor="receive-date">{tr("date")}</Label><Input id="receive-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
            <dl className="border-y py-3 text-sm space-y-2"><div className="flex justify-between gap-2"><dt>{tr("purchaseTotal")}</dt><dd>{money(total)}</dd></div><div className="flex justify-between gap-2"><dt>{tr("paidNow")}</dt><dd>{money(Number(paid || 0))}</dd></div><div className="flex justify-between gap-2 font-semibold"><dt>{tr("remainingAfter")}</dt><dd>{money(supplierDue(total, Number(paid || 0)))}</dd></div></dl>
          </>}
          {validation && qty && <p role="alert" className="text-sm text-destructive">{tr(validation)}</p>}
          <div className="space-y-1">
            <Label>{t("products.receive.reference")}</Label>
            <Input value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t("products.receive.note")}</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => run.mutate()} disabled={!!validation || (isPurchase && !date) || run.isPending}>
            {t("products.receive.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
