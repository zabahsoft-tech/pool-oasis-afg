import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Check, X, Zap } from "lucide-react";
import { useState } from "react";

const TONE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  approved: "bg-emerald-500/10 text-emerald-600",
  rejected: "bg-rose-500/10 text-rose-600",
};

export function PaymentsTab() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();

  const { data: topups = [] } = useQuery({
    queryKey: ["admin-topups"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallet_topups")
        .select("*, tenants(name, slug)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const approve = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.rpc as any)("approve_topup", { _id: id });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t("superAdmin.approved")); qc.invalidateQueries({ queryKey: ["admin-topups"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const reject = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("reject_topup", { _id: rejectId, _reason: rejectReason });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("superAdmin.rejected"));
      setRejectId(null); setRejectReason("");
      qc.invalidateQueries({ queryKey: ["admin-topups"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const chargeAll = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase.rpc as any)("charge_all_monthly_fees");
      if (error) throw error;
      return data as number;
    },
    onSuccess: (n) => { toast.success(t("superAdmin.chargedN", { n })); qc.invalidateQueries(); },
    onError: (e: any) => toast.error(e.message),
  });

  const pending = topups.filter((r: any) => r.status === "pending");
  const others = topups.filter((r: any) => r.status !== "pending");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">{t("superAdmin.pendingTopups")} ({pending.length})</CardTitle>
          <Button size="sm" variant="outline" onClick={() => chargeAll.mutate()} disabled={chargeAll.isPending}>
            <Zap className="h-4 w-4 me-1" /> {t("superAdmin.chargeAll")}
          </Button>
        </CardHeader>
        <CardContent>
          <Table topups={pending} onApprove={(id: string) => approve.mutate(id)} onReject={setRejectId} t={t} locale={i18n.language} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("superAdmin.topupHistory")}</CardTitle></CardHeader>
        <CardContent>
          <Table topups={others} t={t} locale={i18n.language} />
        </CardContent>
      </Card>

      {rejectId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setRejectId(null)}>
          <div className="bg-card rounded-lg p-4 max-w-sm w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold">{t("superAdmin.rejectTopup")}</h3>
            <Input placeholder={t("superAdmin.reason")} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRejectId(null)}>{t("common.cancel")}</Button>
              <Button variant="destructive" onClick={() => reject.mutate()} disabled={reject.isPending}>
                {t("superAdmin.reject")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Table({ topups, onApprove, onReject, t, locale }: any) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[850px] text-sm">
        <thead>
          <tr className="text-muted-foreground border-b">
            <th className="text-start py-2 px-2">{t("wallet.date")}</th>
            <th className="text-start py-2 px-2">{t("superAdmin.pool")}</th>
            <th className="text-start py-2 px-2">{t("wallet.method")}</th>
            <th className="text-start py-2 px-2">{t("wallet.reference")}</th>
            <th className="text-end py-2 px-2">{t("wallet.amount")}</th>
            <th className="text-start py-2 px-2">{t("common.status")}</th>
            {onApprove && <th className="text-end py-2 px-2"></th>}
          </tr>
        </thead>
        <tbody>
          {topups.map((r: any) => (
            <tr key={r.id} className="border-b">
              <td className="py-2 px-2 text-start text-xs whitespace-nowrap"><bdi dir="ltr">{new Date(r.created_at).toLocaleString(locale)}</bdi></td>
              <td className="py-2 px-2 text-start font-medium">{r.tenants?.name || "—"}</td>
              <td className="py-2 px-2 text-start"><bdi dir="auto">{t(`wallet.m_${r.method === "bank_transfer" ? "bank" : r.method}`, r.method)}</bdi></td>
              <td className="py-2 px-2 text-start"><bdi dir="auto">{r.reference || "—"}</bdi><div className="text-xs text-muted-foreground">{r.note}</div></td>
              <td className="py-2 px-2 text-end"><bdi dir="ltr">{r.amount.toLocaleString(locale)}</bdi></td>
              <td className="py-2 px-2 text-start">
                <Badge className={TONE[r.status]} variant="secondary">{t(`superAdmin.paymentStatus.${r.status}`, r.status)}</Badge>
                {r.reject_reason && <div className="text-xs text-rose-600">{r.reject_reason}</div>}
              </td>
              {onApprove && (
                <td className="py-2 px-2 text-end">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" aria-label={t("superAdmin.approve")} onClick={() => onApprove(r.id)}><Check className="h-3 w-3" /></Button>
                    <Button size="sm" variant="outline" aria-label={t("superAdmin.reject")} onClick={() => onReject(r.id)}><X className="h-3 w-3" /></Button>
                  </div>
                </td>
              )}
            </tr>
          ))}
          {topups.length === 0 && (
            <tr><td colSpan={onApprove ? 7 : 6} className="py-4 text-center text-muted-foreground">—</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
