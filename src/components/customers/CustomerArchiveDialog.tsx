import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Archive, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type ArchivableCustomer = {
  id: string;
  full_name: string;
  archived_at?: string | null;
};

const ERROR_CODES = [
  "authentication_required",
  "customer_not_found",
  "permission_denied",
  "customer_has_open_visit",
  "customer_has_active_locker",
  "customer_cap_reached",
  "archive_reason_too_long",
] as const;

export function CustomerArchiveDialog({
  customer,
  onClose,
  onChanged,
}: {
  customer: ArchivableCustomer | null;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const archived = Boolean(customer?.archived_at);

  useEffect(() => {
    setReason("");
    setErrorMessage("");
  }, [customer?.id, archived]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!customer) throw new Error("customer_not_found");
      const { error } = await supabase.rpc("set_customer_archived", {
        _customer_id: customer.id,
        _archived: !archived,
        _reason: archived ? "" : reason.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t(archived ? "customers.archive.restored" : "customers.archive.success"));
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customers-light"] });
      qc.invalidateQueries({ queryKey: ["pos-customers"] });
      if (customer) qc.invalidateQueries({ queryKey: ["customer-full", customer.id] });
      onChanged?.();
      onClose();
    },
    onError: (error: any) => {
      const code = ERROR_CODES.find((value) => error.message?.includes(value));
      const message = code
        ? t(`customers.archive.errors.${code}`, { defaultValue: error.message })
        : error.message;
      setErrorMessage(message);
    },
  });

  return (
    <AlertDialog open={Boolean(customer)} onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(archived ? "customers.archive.restoreTitle" : "customers.archive.title", { name: customer?.full_name ?? "" })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(archived ? "customers.archive.restoreDescription" : "customers.archive.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {!archived && (
          <div className="space-y-2">
            <Label htmlFor="customer-archive-reason">{t("customers.archive.reason")}</Label>
            <Textarea
              id="customer-archive-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t("customers.archive.reasonPlaceholder")}
            />
          </div>
        )}
        {errorMessage && <Alert variant="destructive"><AlertDescription>{errorMessage}</AlertDescription></Alert>}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>{t("common.cancel")}</AlertDialogCancel>
          <Button
            variant={archived ? "default" : "destructive"}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : archived ? <RotateCcw className="h-4 w-4 me-2" /> : <Archive className="h-4 w-4 me-2" />}
            {t(archived ? "customers.archive.restore" : "customers.archive.confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
