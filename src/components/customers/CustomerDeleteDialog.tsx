import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListSkeleton } from "@/components/skeletons/Skeletons";
import { customerDeletionBlockers } from "@/lib/customers/customerDeletion";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type DeletableCustomer = {
  id: string;
  full_name: string;
  member_code: string;
};

type DeletionPreview = {
  customerId: string;
  memberCode: string;
  completedSales: number;
  voidedSales: number;
  usableMemberships: number;
  totalMemberships: number;
  openVisits: number;
  totalVisits: number;
  activeLockers: number;
  totalLockerRentals: number;
  reservations: number;
  keyAssignments: number;
  canDelete: boolean;
};

const ERROR_CODES = [
  "authentication_required",
  "customer_not_found",
  "permission_denied",
  "member_code_confirmation",
  "customer_has_completed_payments",
  "customer_has_active_packages",
  "customer_has_open_visit",
  "customer_has_active_locker",
  "customer_delete_failed",
] as const;

export function CustomerDeleteDialog({
  customer,
  onClose,
  onDeleted,
  onManagePayments,
  onManageRecords,
}: {
  customer: DeletableCustomer | null;
  onClose: () => void;
  onDeleted: () => void;
  onManagePayments?: () => void;
  onManageRecords?: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [confirmation, setConfirmation] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const { data: preview, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["customer-deletion-preview", customer?.id],
    enabled: Boolean(customer),
    queryFn: async () => {
      if (!customer) throw new Error("customer_not_found");
      const { data, error } = await supabase.rpc("customer_deletion_preview", { _customer_id: customer.id });
      if (error) throw error;
      return data as unknown as DeletionPreview;
    },
    retry: false,
  });

  useEffect(() => {
    setConfirmation("");
    setErrorMessage("");
  }, [customer?.id]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!customer || !preview) throw new Error("customer_not_found");
      const { error } = await supabase.rpc("delete_customer_permanently", {
        _customer_id: customer.id,
        _member_code: confirmation,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("customers.delete.success"));
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customers-light"] });
      qc.invalidateQueries({ queryKey: ["pos-customers"] });
      onClose();
      onDeleted();
    },
    onError: (deleteError: any) => {
      const code = ERROR_CODES.find((value) => deleteError.message?.includes(value));
      setErrorMessage(code ? t(`customers.delete.errors.${code}`, { defaultValue: deleteError.message }) : deleteError.message);
      if (code?.startsWith("customer_has_")) refetch();
    },
  });

  const blockerCodes = preview ? customerDeletionBlockers(preview) : [];
  const blockers = blockerCodes.map((code) => {
    if (code === "customer_has_completed_payments") return t("customers.delete.blockerPayments", { count: preview!.completedSales });
    if (code === "customer_has_active_packages") return t("customers.delete.blockerPackages", { count: preview!.usableMemberships });
    if (code === "customer_has_open_visit") return t("customers.delete.blockerVisits", { count: preview!.openVisits });
    return t("customers.delete.blockerLockers", { count: preview!.activeLockers });
  });
  const canDelete = Boolean(preview?.canDelete) && confirmation === customer?.member_code && !mutation.isPending;
  const remainingHistory = preview
    ? Math.max(0, preview.totalMemberships - preview.usableMemberships) + preview.totalVisits + preview.totalLockerRentals + preview.reservations + preview.keyAssignments
    : 0;

  return (
    <AlertDialog open={Boolean(customer)} onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <AlertDialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("customers.delete.title", { name: customer?.full_name ?? "" })}</AlertDialogTitle>
          <AlertDialogDescription>{t("customers.delete.description")}</AlertDialogDescription>
        </AlertDialogHeader>

        {isLoading ? <ListSkeleton rows={4} /> : isError || !preview ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{t("customers.delete.previewFailed")}</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>{(error as any)?.message}</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>{t("errors.tryAgain")}</Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            {blockers.length > 0 ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{t("customers.delete.blockedTitle")}</AlertTitle>
                <AlertDescription>
                  <ul className="ms-4 list-disc space-y-1">
                    {blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
                  </ul>
                  {preview.completedSales > 0 && onManagePayments && (
                    <Button variant="outline" size="sm" className="mt-3" onClick={onManagePayments}>
                      {t("customers.delete.managePayments")}
                    </Button>
                  )}
                  {onManageRecords && <Button variant="outline" size="sm" className="mt-3 ms-2" onClick={onManageRecords}>{t("customers.related.title")}</Button>}
                </AlertDescription>
              </Alert>
            ) : (
              <Alert>
                <AlertTitle>{t("customers.delete.readyTitle")}</AlertTitle>
                <AlertDescription>{t("customers.delete.readyDescription")}</AlertDescription>
              </Alert>
            )}

            {remainingHistory > 0 && (
              <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                {t("customers.delete.remainingHistory", { count: remainingHistory })}
              </p>
            )}
            {preview.voidedSales > 0 && <p className="text-xs text-muted-foreground">{t("customers.delete.voidedSales", { count: preview.voidedSales })}</p>}

            <div className="space-y-2">
              <Label htmlFor="customer-delete-confirmation">{t("customers.delete.confirmLabel", { code: preview.memberCode })}</Label>
              <Input
                id="customer-delete-confirmation"
                dir="ltr"
                autoComplete="off"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder={preview.memberCode}
                disabled={!preview.canDelete || mutation.isPending}
              />
            </div>
          </div>
        )}
        {errorMessage && <Alert variant="destructive"><AlertDescription>{errorMessage}</AlertDescription></Alert>}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>{t("common.cancel")}</AlertDialogCancel>
          <Button variant="destructive" disabled={!canDelete} onClick={() => mutation.mutate()}>
            {mutation.isPending ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : <Trash2 className="h-4 w-4 me-2" />}
            {t("customers.delete.confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
