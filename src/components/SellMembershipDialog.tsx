import { appDate } from '@/lib/dates/calendar';
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useActivePackages } from "@/hooks/useActivePackages";
import { Switch } from "@/components/ui/switch";
import { entriesRemainingAfterCurrentVisit } from "@/lib/visits/membershipCheckIn";
import { CustomerSearch } from "@/components/pos/CustomerSearch";
import { membershipPrice } from "@/lib/customers/membershipRules";

interface Props {
  customerId?: string;
  trigger: React.ReactNode;
  forCurrentVisit?: boolean;
  onSold?: (includeCurrentVisit: boolean) => void;
}

export function SellMembershipDialog({ customerId: fixedCustomerId, trigger, forCurrentVisit = false, onSold }: Props) {
  const { t } = useTranslation();
  const { user, canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pickedCustomerId, setPickedCustomerId] = useState("");
  const customerId = fixedCustomerId ?? pickedCustomerId;
  const customer = useQuery({
    queryKey: ["membership-sale-customer", customerId], enabled: open && !!customerId,
    queryFn: async () => {
      const { data, error } = await supabase.from("customers").select("id,full_name,phone,member_code").eq("id", customerId).single();
      if (error) throw error;
      return data;
    },
  });
  const [packageId, setPackageId] = useState("");
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "other">("cash");
  const [includeCurrentVisit, setIncludeCurrentVisit] = useState(true);
  const shift = useQuery({
    queryKey: ["membership-sale-shift", user?.id],
    enabled: open && Boolean(user),
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase.from("cashbox_sessions").select("id").eq("operator_id", user.id).eq("status", "open").limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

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

  const activeMemberships = useActivePackages(open ? customerId : null);
  const owned = activeMemberships.data;
  const hasActiveMembership = (owned?.size ?? 0) > 0;
  const selected = useMemo(() => packages.find((p) => p.id === packageId), [packages, packageId]);

  const finalPrice = selected
    ? membershipPrice(selected.price, discount)
    : 0;

  const sell = useMutation({
    mutationFn: async () => {
      if (!canManageAccounting) throw new Error(t("staffPage.paymentDenied"));
      if (!selected || !customerId) throw new Error("Pick a package and customer");
      const fresh = await activeMemberships.refetch();
      if (fresh.error) throw fresh.error;
      if ((fresh.data?.size ?? 0) > 0) throw new Error("membership_already_active");
      const { error } = await supabase.rpc("purchase_customer_membership", {
        _customer_id: customerId,
        _package_id: selected.id,
        _discount_percent: discount,
        _payment_method: paymentMethod,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["memberships"] }),
        qc.invalidateQueries({ queryKey: ["customer-active-packages", customerId] }),
        qc.invalidateQueries({ queryKey: ["active-membership", customerId] }),
        qc.invalidateQueries({ queryKey: ["customer-memberships", customerId] }),
        qc.invalidateQueries({ queryKey: ["entry-fee-group"] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      onSold?.(includeCurrentVisit);
      toast.success(t("memberships.sold"));
      setOpen(false);
      setPackageId(""); setDiscount(0);
      for (const key of ["customer-full", "customer-deletion-preview", "pos-sales", "sales", "cashbox"]) qc.invalidateQueries({ queryKey: [key] });
    },
    retry: false,
    onError: (e: any) => toast.error(/membership_already_active|package_already_active/.test(String(e.message)) ? t("memberships.oneActiveOnly") : String(e.message).includes("no_open_shift") ? t("customers.related.openShift") : e.message),
  });

  if (!canManageAccounting) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) { setIncludeCurrentVisit(true); if (selected) setDiscount(selected.discount_percent ?? 0); } }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("memberships.sell")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {!fixedCustomerId && <div className="space-y-1"><Label>{t("customers.title")}</Label><CustomerSearch customerId={customerId} selectedCustomer={customer.data} allowWalkIn={false} onSelect={(id) => { setPickedCustomerId(id); setPackageId(""); setDiscount(0); }} /></div>}
          {hasActiveMembership && <Alert><AlertDescription>{t("memberships.oneActiveOnly")}</AlertDescription></Alert>}
          {!shift.isLoading && !shift.data && <Alert><AlertDescription>{t("customers.related.openShift")} <Button size="sm" variant="outline" asChild><Link to="/app/pos">{t("customers.related.goToPos")}</Link></Button></AlertDescription></Alert>}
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
                  const isOwned = hasActiveMembership;
                  const until = owned?.values().next().value;
                  return (
                  <SelectItem key={p.id} value={p.id} disabled={isOwned}>
                    {p.name} — {p.price} ؋
                    {isOwned && <span className="ms-2 text-xs text-primary">· {t("memberships.oneActiveOnly")}{until ? ` (${t("memberships.until")} ${appDate(new Date(until))})` : ""}</span>}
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
              {forCurrentVisit && (
                <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="membership-current-visit" className="cursor-pointer">{t("memberships.useForCurrentVisit")}</Label>
                    <Switch id="membership-current-visit" checked={includeCurrentVisit} onCheckedChange={setIncludeCurrentVisit} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {includeCurrentVisit
                      ? selected.entries_included != null
                        ? t("memberships.currentVisitEntriesRemaining", { count: entriesRemainingAfterCurrentVisit(selected.entries_included, true) })
                        : t("memberships.currentVisitIncludedHint")
                      : t("memberships.currentVisitExcludedHint")}
                  </p>
                </div>
              )}
            </>
          )}
          <div className="space-y-1"><Label>{t("pos.payment")}</Label><Select value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as "cash" | "card" | "other")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="cash">{t("pos.cash")}</SelectItem><SelectItem value="card">{t("pos.card")}</SelectItem><SelectItem value="other">{t("pos.otherPay")}</SelectItem></SelectContent></Select></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => sell.mutate()} disabled={!selected || !customerId || hasActiveMembership || activeMemberships.isFetching || activeMemberships.isError || !shift.data || sell.isPending}>
            {t("memberships.confirmSale")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
