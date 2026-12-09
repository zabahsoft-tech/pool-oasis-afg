import { appDate } from '@/lib/dates/calendar';
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Archive, CalendarDays, CreditCard, KeyRound, LogOut, Pencil, Settings2, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { daysRemaining, rentalPhase, rentalStatusKey, type Locker, type LockerRental } from "@/lib/lockers/rentals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locker: Locker | null;
  rental: LockerRental | null;
  canManageRentals: boolean;
  canManageAccounting: boolean;
  canEditLocker: boolean;
  onAssign: () => void;
  onEditRental: () => void;
  onEditLocker: () => void;
  onPayment: () => void;
};

export function LockerDetailsDialog({
  open,
  onOpenChange,
  locker,
  rental,
  canManageRentals,
  canManageAccounting,
  canEditLocker,
  onAssign,
  onEditRental,
  onEditLocker,
  onPayment,
}: Props) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const formatDate = (value: string) => appDate(new Date(`${value}T12:00:00`), i18n.language, { year: "numeric", month: "short", day: "numeric" });

  const end = useMutation({
    mutationFn: async () => {
      if (!rental) return;
      const { error } = await (supabase.rpc as any)("end_locker_rental", { _id: rental.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("lockers.rentalEnded"));
      qc.invalidateQueries({ queryKey: ["lockers"] });
      qc.invalidateQueries({ queryKey: ["locker-rentals"] });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      const code = [
        "plan_expired_read_only", "payment_not_authorized", "not_authorized", "not_authenticated",
        "rental_not_found", "rental_identity_immutable", "paid_rental_immutable", "payment_sale_required",
        "invalid_payment_state", "locker_not_found", "locker_status_locked",
      ].find((value) => error.message.includes(value));
      toast.error(code ? t(`lockers.errors.${code}`) : t("lockers.errors.end_failed"));
    },
  });

  if (!locker) return null;
  const phase = rental ? rentalPhase(rental) : null;
  const remaining = rental ? daysRemaining(rental.ends_on) : 0;

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!end.isPending) onOpenChange(value); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><KeyRound className="h-6 w-6" /></div>
            <div>
              <DialogTitle className="flex items-center gap-2"><bdi>{locker.code}</bdi><Badge variant="outline">{t(`lockers.status_${locker.status}`)}</Badge></DialogTitle>
              <DialogDescription>{t(`lockers.zone_${locker.zone}`)}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {rental ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-xl border bg-accent/30 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{rental.customers?.full_name ?? "—"}</p>
                <p className="text-xs text-muted-foreground"><bdi>{rental.customers?.member_code ?? "—"}</bdi>{rental.customers?.phone ? ` · ${rental.customers.phone}` : ""}</p>
              </div>
              <Badge variant={rental.payment_status === "paid" ? "default" : "secondary"}>
                {rental.price === 0 ? t("lockers.free") : t(`lockers.payment_${rental.payment_status}`)}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />{t("lockers.startDate")}</p>
                <p className="mt-1 text-sm font-medium"><bdi>{formatDate(rental.starts_on)}</bdi></p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />{t("lockers.endDate")}</p>
                <p className="mt-1 text-sm font-medium"><bdi>{formatDate(rental.ends_on)}</bdi></p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">{t("lockers.price")}</p>
                <p className="mt-1 text-sm font-semibold"><bdi>{rental.price.toLocaleString()} AFN</bdi></p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">{t("lockers.rentalStatus")}</p>
                <p className="mt-1 text-sm font-medium">{t(`lockers.rental_${rentalStatusKey(rental)}`)}</p>
                {phase === "current" && <p className="mt-0.5 text-xs text-muted-foreground">{remaining >= 0 ? t("lockers.daysLeft", { count: remaining }) : ""}</p>}
              </div>
            </div>

            {rental.payment_status === "paid" && (
              <p className="text-xs text-muted-foreground">{t("lockers.paidVia", { method: t(`lockers.method_${rental.payment_method ?? "other"}`), date: rental.paid_at ? appDate(new Date(rental.paid_at), i18n.language) : "—" })}</p>
            )}
            {rental.notes && <p className="rounded-xl border p-3 text-sm text-muted-foreground">{rental.notes}</p>}

            {canManageRentals && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={onEditRental}><Pencil className="h-4 w-4 me-2" />{t("lockers.editRental")}</Button>
                {rental.payment_status === "due" && rental.price > 0 && canManageAccounting && (
                  <Button variant="outline" size="sm" onClick={onPayment}><CreditCard className="h-4 w-4 me-2" />{t("lockers.recordPayment")}</Button>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild><Button variant="ghost" size="sm" className="text-destructive"><LogOut className="h-4 w-4 me-2" />{t("lockers.endRental")}</Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>{t("lockers.endRental")}</AlertDialogTitle><AlertDialogDescription>{t("lockers.endRentalHint")}</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel><AlertDialogAction onClick={() => end.mutate()}>{t("lockers.confirmEnd")}</AlertDialogAction></AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-6 text-center">
            <Archive className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">{t(`lockers.status_${locker.status}`)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{locker.status === "available" ? t("lockers.readyToAssign") : t("lockers.notRentable")}</p>
            {locker.status === "available" && canManageRentals && <Button className="mt-4" onClick={onAssign}>{t("lockers.assignRental")}</Button>}
          </div>
        )}

        {locker.notes && <><Separator /><p className="text-sm text-muted-foreground">{locker.notes}</p></>}
        {canEditLocker && <DialogFooter><Button variant="outline" onClick={onEditLocker}><Settings2 className="h-4 w-4 me-2" />{t("lockers.editLocker")}</Button></DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
