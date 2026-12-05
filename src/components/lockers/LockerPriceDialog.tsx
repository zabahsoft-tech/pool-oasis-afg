import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CircleDollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { isValidLockerPrice } from "@/lib/lockers/rentals";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: number;
  onSaved: () => void | Promise<void>;
};

export function LockerPriceDialog({ open, onOpenChange, value, onSaved }: Props) {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const [price, setPrice] = useState(String(value));

  useEffect(() => {
    if (open) setPrice(String(value));
  }, [open, value]);

  const save = useMutation({
    mutationFn: async () => {
      if (!tenant) throw new Error("not_authenticated");
      const numericPrice = Number(price);
      if (price.trim() === "" || !isValidLockerPrice(numericPrice)) throw new Error("invalid_rental_price");
      const { error } = await supabase
        .from("tenants")
        .update({ locker_rental_price: numericPrice })
        .eq("id", tenant.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await onSaved();
      toast.success(t("lockers.standardPriceUpdated"));
      onOpenChange(false);
    },
    onError: (error: any) => {
      const key = String(error?.message ?? "save_failed");
      toast.error(t(`lockers.errors.${key}`, { defaultValue: t("lockers.errors.save_failed") }));
    },
  });

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!save.isPending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CircleDollarSign className="h-5 w-5" />
          </div>
          <DialogTitle>{t("lockers.standardPrice")}</DialogTitle>
          <DialogDescription>{t("lockers.standardPriceAdminHint")}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="standard-locker-price">{t("lockers.standardPricePerRental")}</Label>
            <div className="relative">
              <Input
                id="standard-locker-price"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                className="pe-14 text-lg font-semibold"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                autoFocus
              />
              <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">AFN</span>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">{t("lockers.standardPriceExistingHint")}</p>
          </div>
          <DialogFooter className="gap-2 space-x-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={save.isPending || price.trim() === ""}>
              {save.isPending ? t("common.loading") : t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
