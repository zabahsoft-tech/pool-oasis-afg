import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CreditCard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { LockerRental, PaymentMethod } from "@/lib/lockers/rentals";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; rental: LockerRental | null };

export function LockerPaymentDialog({ open, onOpenChange, rental }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  useEffect(() => { if (open) setMethod("cash"); }, [open]);

  const settle = useMutation({
    mutationFn: async () => {
      if (!rental) return;
      const { error } = await (supabase.rpc as any)("settle_locker_rental", { _id: rental.id, _payment_method: method });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("lockers.paymentRecorded"));
      qc.invalidateQueries({ queryKey: ["locker-rentals"] });
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(t(`lockers.errors.${e?.message}`, { defaultValue: t("lockers.errors.payment_failed") })),
  });

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!settle.isPending) onOpenChange(value); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5 text-primary" />{t("lockers.recordPayment")}</DialogTitle>
          <DialogDescription>{t("lockers.recordPaymentHint")}</DialogDescription>
        </DialogHeader>
        {rental && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted/40 p-4">
              <p className="font-medium">{rental.customers?.full_name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("lockers.code")} <bdi>{rental.lockers?.code ?? "—"}</bdi></p>
              <p className="mt-3 text-2xl font-bold"><bdi>{rental.price.toLocaleString()} AFN</bdi></p>
            </div>
            <div className="space-y-2">
              <Label>{t("lockers.paymentMethod")}</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(["cash", "card", "other"] as const).map((m) => <SelectItem key={m} value={m}>{t(`lockers.method_${m}`)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button disabled={settle.isPending || !rental} onClick={() => settle.mutate()}>{settle.isPending ? t("common.loading") : t("lockers.confirmPayment")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
