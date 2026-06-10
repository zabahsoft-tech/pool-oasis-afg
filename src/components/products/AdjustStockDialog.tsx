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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const KINDS = ["adjustment", "waste", "transfer_in", "transfer_out", "initial"] as const;

export function AdjustStockDialog({
  product, open, onOpenChange,
}: { product: any | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [delta, setDelta] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]>("adjustment");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) { setDelta(""); setKind("adjustment"); setReason(""); setNote(""); }
  }, [open]);

  const run = useMutation({
    mutationFn: async () => {
      if (!product) return;
      const { error } = await (supabase.rpc as any)("adjust_stock", {
        _product_id: product.id,
        _delta: Number(delta),
        _reason: reason || null,
        _note: note || null,
        _kind: kind,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.save"));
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
          <DialogTitle>{t("products.adjust.title")} — {product?.name}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1">
            <Label>{t("products.adjust.kind")}</Label>
            <Select value={kind} onValueChange={(v: any) => setKind(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => (
                  <SelectItem key={k} value={k}>{t(`products.adjust.kinds.${k}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>{t("products.adjust.delta")}</Label>
            <Input type="number" step="any" value={delta} onChange={(e) => setDelta(e.target.value)}
              placeholder="e.g. -3 or 10" />
          </div>
          <div className="space-y-1">
            <Label>{t("products.adjust.reason")}</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t("products.receive.note")}</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => run.mutate()} disabled={!delta || Number(delta) === 0 || run.isPending}>
            {t("products.adjust.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
