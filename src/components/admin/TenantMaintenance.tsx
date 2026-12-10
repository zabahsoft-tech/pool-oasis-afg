import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { appDateTime } from "@/lib/dates/calendar";

type Tenant = { id: string; name: string };
type Action = "reset" | "delete_pool";
type Preview = Record<string, number>;

type AdminAction = {
  id: string;
  action: "reset_data" | "delete_pool" | "delete_account";
  reason: string;
  created_at: string;
};

async function callAdminTenants(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("admin-tenants", { body });
  if (error) {
    const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
    if (context?.json) {
      try {
        const payload = await context.json() as { error?: unknown };
        if (typeof payload.error === "string") throw new Error(payload.error);
      } catch (parsed) {
        if (parsed instanceof Error && parsed.message !== error.message) throw parsed;
      }
    }
    throw new Error("request_failed");
  }
  if (data && typeof data.error === "string") throw new Error(data.error);
  return data;
}

export function TenantMaintenance({ tenant, onDeleted }: { tenant: Tenant; onDeleted: () => void }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const { data: preview = {}, refetch: refetchPreview } = useQuery<Preview>({
    queryKey: ["admin-tenant-maintenance", tenant.id],
    queryFn: () => callAdminTenants({ action: "preview", tenant_id: tenant.id }),
  });

  const { data: history = [] } = useQuery<AdminAction[]>({
    queryKey: ["admin-tenant-actions", tenant.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("super_admin_actions")
        .select("id,action,reason,created_at")
        .eq("tenant_id", tenant.id)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return (data ?? []) as AdminAction[];
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin-tenants"] });
    qc.invalidateQueries({ queryKey: ["admin-tenant", tenant.id] });
    qc.invalidateQueries({ queryKey: ["admin-tenant-usage", tenant.id] });
    qc.invalidateQueries({ queryKey: ["admin-tenant-activity", tenant.id] });
    qc.invalidateQueries({ queryKey: ["admin-tenant-maintenance", tenant.id] });
    qc.invalidateQueries({ queryKey: ["admin-tenant-actions", tenant.id] });
  };

  const run = useMutation({
    mutationFn: (selected: Action) => callAdminTenants({
      action: selected,
      tenant_id: tenant.id,
      confirmation,
      reason: reason.trim(),
    }),
    onSuccess: (result, selected) => {
      const failed = Number(result?.auth_cleanup_failed ?? 0);
      if (selected === "reset") toast.success(t("superAdmin.maintenance.resetDone"));
      else if (failed > 0) toast.warning(t("superAdmin.maintenance.deleteCleanupWarning", { count: failed }));
      else toast.success(t("superAdmin.maintenance.deleteDone"));
      setAction(null);
      setReason("");
      setConfirmation("");
      invalidate();
      if (selected === "delete_pool") onDeleted();
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "request_failed";
      const known = ["confirmation_mismatch", "reason_required", "tenant_not_found", "forbidden", "unauthorized", "invalid_request"];
      const code = known.includes(message) ? message : "request_failed";
      toast.error(t(`superAdmin.maintenance.errors.${code}`));
    },
  });

  const open = (selected: Action) => {
    setReason("");
    setConfirmation("");
    setAction(selected);
  };
  const close = () => {
    if (!run.isPending) setAction(null);
  };
  const activeRecords = (preview.open_visits ?? 0) + (preview.open_shifts ?? 0) +
    (preview.active_locker_rentals ?? 0) + (preview.active_equipment_rentals ?? 0);
  const countKeys = ["customers", "sales", "visits", "memberships", "expenses", "money_movements", "stock_movements", "documents"];

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="text-sm font-medium">{t("superAdmin.maintenance.previewTitle")}</div>
          <Button size="sm" variant="ghost" onClick={() => void refetchPreview()}>{t("common.refresh")}</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {countKeys.map((key) => (
            <div key={key} className="rounded-md bg-muted/40 p-2 text-center">
              <div className="text-lg font-semibold"><bdi dir="ltr">{preview[key] ?? 0}</bdi></div>
              <div className="text-xs text-muted-foreground">{t(`superAdmin.maintenance.counts.${key}`)}</div>
            </div>
          ))}
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          {t("superAdmin.maintenance.userCount", { count: preview.users ?? 0 })}
        </div>
        {activeRecords > 0 && (
          <p className="mt-3 flex gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {t("superAdmin.maintenance.openActivity", { count: activeRecords })}
          </p>
        )}
      </div>

      <div className="rounded-lg border p-3 space-y-3">
        <div className="text-sm font-medium">{t("superAdmin.maintenance.resetTitle")}</div>
        <p className="text-xs text-muted-foreground">{t("superAdmin.maintenance.resetHint")}</p>
        <p className="text-xs text-muted-foreground">{t("superAdmin.maintenance.resetKeeps")}</p>
        <Button size="sm" variant="outline" onClick={() => open("reset")}>
          <RotateCcw className="h-4 w-4 me-1" /> {t("superAdmin.maintenance.resetAction")}
        </Button>
      </div>

      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 space-y-3">
        <div className="text-sm font-medium text-destructive">{t("superAdmin.maintenance.deleteTitle")}</div>
        <p className="text-xs text-muted-foreground">{t("superAdmin.maintenance.deleteHint")}</p>
        <Button size="sm" variant="destructive" onClick={() => open("delete_pool")}>
          <Trash2 className="h-4 w-4 me-1" /> {t("superAdmin.maintenance.deleteAction")}
        </Button>
      </div>

      {history.length > 0 && (
        <div className="rounded-lg border p-3">
          <div className="mb-2 text-sm font-medium">{t("superAdmin.maintenance.historyTitle")}</div>
          <ul className="divide-y text-xs">
            {history.map((item) => (
              <li key={item.id} className="py-2 space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{t(`superAdmin.maintenance.history.${item.action}`)}</span>
                  <bdi dir="ltr" className="text-muted-foreground">{appDateTime(new Date(item.created_at), i18n.language)}</bdi>
                </div>
                <p className="text-muted-foreground">{item.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <AlertDialog open={action !== null} onOpenChange={(next) => !next && close()}>
        <AlertDialogContent dir={i18n.dir()}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t(`superAdmin.maintenance.${action === "reset" ? "resetConfirmTitle" : "deleteConfirmTitle"}`)}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(`superAdmin.maintenance.${action === "reset" ? "resetConfirmHint" : "deleteConfirmHint"}`, { name: tenant.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="maintenance-reason">{t("superAdmin.maintenance.reasonLabel")}</Label>
              <Textarea id="maintenance-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="maintenance-confirmation">{t("superAdmin.typeToConfirm", { name: tenant.name })}</Label>
              <Input id="maintenance-confirmation" dir="auto" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={run.isPending}>{t("common.cancel")}</AlertDialogCancel>
            <Button
              variant={action === "delete_pool" ? "destructive" : "default"}
              disabled={run.isPending || confirmation !== tenant.name || reason.trim().length < 3}
              onClick={() => action && run.mutate(action)}
            >
              {action === "reset" ? t("superAdmin.maintenance.resetAction") : t("superAdmin.maintenance.deleteAction")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
