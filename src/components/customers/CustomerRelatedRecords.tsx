import { appDate } from '@/lib/dates/calendar';
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ExternalLink, XCircle } from "lucide-react";
import { standaloneMembershipBlockReason } from "@/lib/customers/customerDeletion";

type Membership = { id: string; status: string; entries_used: number; price_paid: number; packages?: { name: string } | null };
type Sale = { id: string; sale_items?: { membership_id?: string | null }[] };

export function CustomerRelatedRecords({ customerId, memberships, sales, canManage, onPayments }: {
  customerId: string; memberships: Membership[]; sales: Sale[]; canManage: boolean; onPayments: () => void;
}) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [action, setAction] = useState<{ kind: "membership" | "locker"; id: string; name: string } | null>(null);
  const [reason, setReason] = useState("");
  const rentals = useQuery({
    queryKey: ["customer-locker-rentals", customerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("locker_rentals").select("id, status, starts_on, ends_on, price, payment_status, lockers(code)").eq("customer_id", customerId).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const change = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!action) throw new Error("customer_not_found");
      const result = action.kind === "membership"
        ? await supabase.rpc("cancel_standalone_membership", { _membership_id: action.id, _reason: reason.trim() })
        : await supabase.rpc("end_locker_rental", { _id: action.id });
      if (result.error) throw result.error;
    },
    onSuccess: () => {
      toast.success(t("customers.related.updated"));
      setAction(null);
      for (const key of ["customer-full", "customer-deletion-preview", "customer-locker-rentals", "locker-rentals", "lockers", "memberships", "customer-active-packages", "active-membership", "customer-memberships", "dashboard"]) qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (error: Error) => {
      const code = ["membership_has_payment", "membership_already_used", "membership_not_found", "permission_denied"].find((code) => error.message.includes(code));
      toast.error(code ? t(`customers.related.${code}`) : error.message);
    },
  });
  const openAction = (next: NonNullable<typeof action>) => { setReason(""); setAction(next); };
  return <div className="space-y-6">
    <Alert><AlertDescription>{t("customers.related.protected")}</AlertDescription></Alert>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={onPayments}>{t("customers.delete.managePayments")}</Button>
      <Button variant="outline" asChild><Link to="/app/visits"><ExternalLink className="me-2 h-4 w-4" />{t("customers.related.manageVisits")}</Link></Button>
      <Button variant="outline" asChild><Link to="/app/lockers"><ExternalLink className="me-2 h-4 w-4" />{t("nav.lockers")}</Link></Button>
    </div>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{t("memberships.history")}</h2>
      {memberships.length === 0 && <p className="text-sm text-muted-foreground">—</p>}
      <ul className="divide-y rounded-lg border">
        {memberships.map((m) => {
          const linked = sales.some((s) => s.sale_items?.some((item) => item.membership_id === m.id));
          const blocked = standaloneMembershipBlockReason(m, linked);
          return <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 space-y-1"><div className="font-medium">{m.packages?.name ?? "—"}</div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground"><Badge variant="secondary">{t(`memberships.status.${m.status}`)}</Badge><bdi>{m.price_paid.toLocaleString()} ؋</bdi><span>{t("memberships.entries")}: <bdi>{m.entries_used}</bdi></span></div>
              {m.status !== "cancelled" && blocked && <p className="text-xs text-muted-foreground">{t(`customers.related.${blocked}`)}</p>}
            </div>
            {linked ? <Button size="sm" variant="outline" onClick={onPayments}>{t("customers.delete.managePayments")}</Button> : canManage && !blocked && <Button size="sm" variant="outline" onClick={() => openAction({ kind: "membership", id: m.id, name: m.packages?.name ?? "—" })}><XCircle className="me-2 h-4 w-4" />{t("customers.related.cancelPackage")}</Button>}
          </li>;
        })}
      </ul>
    </section>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{t("lockers.history")}</h2>
      {rentals.isError ? <Button variant="outline" onClick={() => rentals.refetch()}>{t("errors.tryAgain")}</Button> : rentals.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ul className="divide-y rounded-lg border">
        {rentals.data?.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="space-y-1"><div className="font-medium"><bdi>{r.lockers?.code ?? "—"}</bdi> · {t(r.status === "active" ? "lockers.rental_current" : "lockers.rental_closed")}</div><p className="text-xs text-muted-foreground"><bdi>{appDate(new Date(`${r.starts_on}T12:00:00`), i18n.language)} — {appDate(new Date(`${r.ends_on}T12:00:00`), i18n.language)}</bdi> · <bdi>{r.price.toLocaleString()} ؋</bdi> · {t(`lockers.payment_${r.payment_status}`)}</p></div>
          {canManage && r.status === "active" && <Button size="sm" variant="outline" onClick={() => openAction({ kind: "locker", id: r.id, name: r.lockers?.code ?? "—" })}>{t("lockers.confirmEnd")}</Button>}
        </li>)}
        {rentals.data?.length === 0 && <li className="p-4 text-sm text-muted-foreground">—</li>}
      </ul>}
    </section>
    <Dialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !change.isPending) setAction(null); }}>
      <DialogContent><DialogHeader><DialogTitle>{action?.kind === "membership" ? t("customers.related.cancelPackage") : t("lockers.confirmEnd")} · <bdi>{action?.name}</bdi></DialogTitle><DialogDescription>{t(action?.kind === "membership" ? "customers.related.cancelDescription" : "customers.related.endDescription")}</DialogDescription></DialogHeader>
        {action?.kind === "membership" && <div className="space-y-2"><Label htmlFor="related-reason">{t("pos.correction.reason")}</Label><Textarea id="related-reason" value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
        <DialogFooter><Button variant="outline" disabled={change.isPending} onClick={() => setAction(null)}>{t("common.cancel")}</Button><Button variant="destructive" disabled={change.isPending || (action?.kind === "membership" && reason.trim().length < 3)} onClick={() => change.mutate()}>{change.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" />}{t(action?.kind === "membership" ? "customers.related.cancelPackage" : "lockers.confirmEnd")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}