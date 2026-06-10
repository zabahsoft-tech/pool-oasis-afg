import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function CountStockDialog({
  product, open, onOpenChange,
}: { product: any | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) { setCounted(product?.stock_qty?.toString() ?? ""); setNote(""); }
  }, [open, product]);

  const current = Number(product?.stock_qty ?? 0);
  const variance = counted === "" ? 0 : Number(counted) - current;

  const run = useMutation({
    mutationFn: async () => {
      if (!product) return;
      const { error } = await (supabase.rpc as any)("count_stock", {
        _product_id: product.id,
        _counted_qty: Number(counted),
        _note: note || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("products.count.title"));
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock_movements"] });
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("products.count.title")} — {product?.name}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="rounded-md border p-3 text-sm flex justify-between">
            <span className="text-muted-foreground">{t("products.count.current")}</span>
            <span className="font-semibold">{current}</span>
          </div>
          <div className="space-y-1">
            <Label>{t("products.count.counted")}</Label>
            <Input type="number" min="0" step="any" value={counted} onChange={(e) => setCounted(e.target.value)} />
          </div>
          {counted !== "" && (
            <div className={`rounded-md border p-3 text-sm flex justify-between ${
              variance === 0 ? "" : variance > 0 ? "text-emerald-600" : "text-destructive"
            }`}>
              <span>{t("products.count.variance")}</span>
              <span className="font-semibold">{variance > 0 ? `+${variance}` : variance}</span>
            </div>
          )}
          <div className="space-y-1">
            <Label>{t("products.receive.note")}</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => run.mutate()} disabled={counted === "" || Number(counted) < 0 || run.isPending}>
            {t("products.count.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
