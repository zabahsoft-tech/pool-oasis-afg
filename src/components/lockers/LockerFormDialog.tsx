import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Archive, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import type { Locker, LockerStatus, LockerZone } from "@/lib/lockers/rentals";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const ZONES: LockerZone[] = ["male", "female", "family", "other"];
const STATUSES: LockerStatus[] = ["available", "assigned", "maintenance", "out_of_order"];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locker?: Locker | null;
  hasActiveRental?: boolean;
};

export function LockerFormDialog({ open, onOpenChange, locker, hasActiveRental = false }: Props) {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [zone, setZone] = useState<LockerZone>("other");
  const [status, setStatus] = useState<LockerStatus>("available");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setCode(locker?.code ?? "");
    setZone(locker?.zone ?? "other");
    setStatus(locker?.status ?? "available");
    setNotes(locker?.notes ?? "");
  }, [open, locker]);

  const save = useMutation({
    mutationFn: async () => {
      if (!tenant || !code.trim()) throw new Error("locker_fields_required");
      const values = { code: code.trim(), zone, status, notes: notes.trim() || null };
      const { error } = locker
        ? await (supabase as any).from("lockers").update(values).eq("id", locker.id)
        : await (supabase as any).from("lockers").insert({ ...values, tenant_id: tenant.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["lockers"] });
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.code === "23505" ? t("lockers.errors.duplicateCode") : t("lockers.errors.save_failed")),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!locker) return;
      const { error } = await (supabase as any).from("lockers").delete().eq("id", locker.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("lockers.lockerDeleted"));
      qc.invalidateQueries({ queryKey: ["lockers"] });
      onOpenChange(false);
    },
    onError: () => toast.error(t("lockers.errors.delete_failed")),
  });

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!save.isPending && !remove.isPending) onOpenChange(value); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Archive className="h-5 w-5 text-primary" />{t(locker ? "lockers.editLocker" : "lockers.new")}</DialogTitle>
          <DialogDescription>{t("lockers.lockerFormHint")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>{t("lockers.code")}</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="A-01" autoFocus />
          </div>
          <div className="space-y-2">
            <Label>{t("lockers.zone")}</Label>
            <Select value={zone} onValueChange={(v) => setZone(v as LockerZone)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ZONES.map((z) => <SelectItem key={z} value={z}>{t(`lockers.zone_${z}`)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("common.status")}</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as LockerStatus)} disabled={hasActiveRental || status === "assigned"}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} disabled={s === "assigned"}>{t(`lockers.status_${s}`)}</SelectItem>)}</SelectContent>
            </Select>
            {hasActiveRental && <p className="text-xs text-muted-foreground">{t("lockers.statusLockedHint")}</p>}
            {!hasActiveRental && status === "assigned" && <p className="text-xs text-muted-foreground">{t("lockers.statusVisitLockedHint")}</p>}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("lockers.notes")}</Label>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("lockers.lockerNotesPlaceholder")} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          {locker && (
            <AlertDialog>
              <AlertDialogTrigger asChild><Button type="button" variant="ghost" className="me-auto text-destructive"><Trash2 className="h-4 w-4 me-2" />{t("common.delete")}</Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>{t("lockers.deleteLocker")}</AlertDialogTitle><AlertDialogDescription>{t("lockers.deleteLockerHint")}</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => remove.mutate()}>{t("common.delete")}</AlertDialogAction></AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button type="button" disabled={!code.trim() || save.isPending} onClick={() => save.mutate()}>{save.isPending ? t("common.loading") : t("common.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
