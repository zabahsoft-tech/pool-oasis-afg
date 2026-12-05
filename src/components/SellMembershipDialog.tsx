import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useActivePackages } from "@/hooks/useActivePackages";

interface Props {
  customerId: string;
  trigger: React.ReactNode;
}

export function SellMembershipDialog({ customerId, trigger }: Props) {
  const { t } = useTranslation();
  const { user, canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [packageId, setPackageId] = useState("");
  const [discount, setDiscount] = useState(0);

  const { data: packages = [] } = useQuery({
    queryKey: ["packages-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("packages")
        .select("*")
        .eq("active", true)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
    enabled: open,
  });

  const { data: owned } = useActivePackages(open ? customerId : null);
  const selected = useMemo(() => packages.find((p) => p.id === packageId), [packages, packageId]);

  const finalPrice = selected
    ? Math.round(selected.price * (1 - (discount || 0) / 100))
    : 0;

  const sell = useMutation({
    mutationFn: async () => {
      if (!canManageAccounting) throw new Error(t("staffPage.paymentDenied"));
      if (!selected) throw new Error("Pick a package");
      if (owned?.has(selected.id)) throw new Error("package_already_active");
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const expires =
        selected.duration_days != null
          ? new Date(Date.now() + selected.duration_days * 86400000).toISOString()
          : null;
      const { error } = await supabase.from("memberships").insert({
        tenant_id: tenantId,
        customer_id: customerId,
        package_id: selected.id,
        starts_at: new Date().toISOString(),
        expires_at: expires,
        entries_total: selected.entries_included,
        price_paid: finalPrice,
        discount_percent_snapshot: discount,
        sold_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("memberships.sold"));
      setOpen(false);
      setPackageId(""); setDiscount(0);
      qc.invalidateQueries({ queryKey: ["memberships"] });
      qc.invalidateQueries({ queryKey: ["customer-active-packages", customerId] });
      qc.invalidateQueries({ queryKey: ["active-membership", customerId] });
      qc.invalidateQueries({ queryKey: ["customer-memberships", customerId] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: any) => toast.error(String(e.message).includes("package_already_active") ? t("memberships.packageAlreadyActive") : e.message),
  });

  if (!canManageAccounting) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o && selected) setDiscount(selected.discount_percent ?? 0); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("memberships.sell")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>{t("packages.title")}</Label>
            <Select value={packageId} onValueChange={(v) => {
              setPackageId(v);
              const p = packages.find((pp) => pp.id === v);
              setDiscount(p?.discount_percent ?? 0);
            }}>
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                {packages.map((p) => {
                  const isOwned = owned?.has(p.id);
                  const until = owned?.get(p.id);
                  return (
                  <SelectItem key={p.id} value={p.id} disabled={isOwned}>
                    {p.name} — {p.price} ؋
                    {isOwned && <span className="ms-2 text-xs text-primary">· {t("memberships.assignedToCustomer")}{until ? ` (${t("memberships.until")} ${new Date(until).toLocaleDateString()})` : ""}</span>}
                  </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          {selected && (
            <>
              <div className="space-y-1">
                <Label>{t("packages.discount")} (%)</Label>
                <Input
                  type="number" min={0} max={100}
                  value={discount}
                  onChange={(e) => setDiscount(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                />
              </div>
              <div className="rounded-lg border p-3 text-sm space-y-1 bg-muted/30">
                <div className="flex justify-between"><span>{t("packages.price")}</span><span>{selected.price} ؋</span></div>
                <div className="flex justify-between"><span>{t("packages.discount")}</span><span>−{discount}%</span></div>
                <div className="flex justify-between font-semibold text-base pt-1 border-t">
                  <span>{t("memberships.totalDue")}</span><span>{finalPrice} ؋</span>
                </div>
                <div className="text-xs text-muted-foreground pt-1">
                  {selected.entries_included != null && <>· {selected.entries_included} {t("memberships.entries")} </>}
                  {selected.duration_days != null && <>· {selected.duration_days} {t("memberships.days")}</>}
                </div>
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => sell.mutate()} disabled={!selected || sell.isPending}>
            {t("memberships.confirmSale")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
