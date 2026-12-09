import { appDateTime } from '@/lib/dates/calendar';
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Wallet, Receipt, BadgePercent } from "lucide-react";
import { PlanPurchase } from "@/components/billing/PlanPurchase";

const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  approved: "bg-emerald-500/10 text-emerald-600",
  rejected: "bg-rose-500/10 text-rose-600",
};

export default function WalletPage() {
  const { t } = useTranslation();
  const { tenant, roles } = useAuth();
  const canFundWallet = roles.includes("tenant_admin");
  const qc = useQueryClient();
  const tenantId = tenant?.id;

  const { data: wallet } = useQuery({
    enabled: !!tenantId,
    queryKey: ["wallet", tenantId],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("tenant_wallets")
        .select("balance,currency,updated_at")
        .eq("tenant_id", tenantId!)
        .maybeSingle();
      return data ?? { balance: 0, currency: "AFN", updated_at: null };
    },
  });

  const { data: topups = [] } = useQuery({
    enabled: !!tenantId,
    queryKey: ["topups", tenantId],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallet_topups")
        .select("*")
        .eq("tenant_id", tenantId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: ledger = [] } = useQuery({
    enabled: !!tenantId,
    queryKey: ["ledger", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallet_ledger")
        .select("*")
        .eq("tenant_id", tenantId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Top-up form
  const [form, setForm] = useState({
    amount: "", method: "bank_transfer", reference: "", note: "",
    paid_at: new Date().toISOString().slice(0, 10),
  });
  const submit = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("submit_topup", {
        _amount: Number(form.amount),
        _method: form.method,
        _reference: form.reference,
        _note: form.note,
        _paid_at: form.paid_at,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("wallet.submitted"));
      setForm({ ...form, amount: "", reference: "", note: "" });
      qc.invalidateQueries({ queryKey: ["topups"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Coupon
  const [couponCode, setCouponCode] = useState("");
  const redeem = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase.rpc as any)("redeem_coupon", { _code: couponCode });
      if (error) throw error;
      return data as { amount: number };
    },
    onSuccess: (r) => {
      toast.success(t("wallet.couponApplied", { amount: r.amount.toLocaleString() }));
      setCouponCode("");
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["ledger"] });
    },
    onError: (e: any) => toast.error(t(`wallet.err_${e.message}` as any, { defaultValue: e.message })),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("wallet.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("wallet.subtitle")}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        <Card className="md:col-span-1">
          <CardHeader><CardTitle className="text-base">{t("wallet.balance")}</CardTitle></CardHeader>
          <CardContent>
            <bdi dir="ltr" className="block text-3xl font-bold">
              {(wallet?.balance ?? 0).toLocaleString()} <span className="text-base text-muted-foreground">{wallet?.currency ?? "AFN"}</span>
            </bdi>
            {wallet?.updated_at && (
              <div className="text-xs text-muted-foreground mt-2">
                {t("wallet.updated")}: {appDateTime(new Date(wallet.updated_at))}
              </div>
            )}
          </CardContent>
        </Card>

        {canFundWallet && <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BadgePercent className="h-4 w-4" /> {t("wallet.applyCoupon")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input placeholder={t("wallet.couponPlaceholder")}
                value={couponCode} onChange={(e) => setCouponCode(e.target.value)} />
              <Button disabled={!couponCode || redeem.isPending} onClick={() => redeem.mutate()}>
                {t("wallet.redeem")}
              </Button>
            </div>
          </CardContent>
        </Card>}
      </div>

      {canFundWallet && <PlanPurchase />}

      {canFundWallet && <Card id="topup">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Receipt className="h-4 w-4" /> {t("wallet.submitTopup")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">{t("wallet.amount")}</Label>
              <Input type="number" value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">{t("wallet.method")}</Label>
              <Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">{t("wallet.m_bank")}</SelectItem>
                  <SelectItem value="cash_deposit">{t("wallet.m_cash")}</SelectItem>
                  <SelectItem value="mobile_money">{t("wallet.m_mobile")}</SelectItem>
                  <SelectItem value="other">{t("wallet.m_other")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">{t("wallet.reference")}</Label>
              <Input value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                placeholder="TXN-12345" />
            </div>
            <div>
              <Label className="text-xs">{t("wallet.paidAt")}</Label>
              <Input type="date" value={form.paid_at}
                onChange={(e) => setForm({ ...form, paid_at: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs">{t("wallet.note")}</Label>
              <Textarea rows={2} value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>
          <div className="mt-3">
            <Button disabled={!form.amount || submit.isPending} onClick={() => submit.mutate()}>
              {t("wallet.submit")}
            </Button>
          </div>
        </CardContent>
      </Card>}

      <Card>
        <CardHeader><CardTitle className="text-base">{t("wallet.topupHistory")}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-b">
                  <th className="text-start py-1 px-2">{t("wallet.date")}</th>
                  <th className="text-start py-1 px-2">{t("wallet.method")}</th>
                  <th className="text-start py-1 px-2">{t("wallet.reference")}</th>
                  <th className="text-end py-1 px-2">{t("wallet.amount")}</th>
                  <th className="text-start py-1 px-2">{t("common.status")}</th>
                </tr>
              </thead>
              <tbody>
                {topups.map((r: any) => (
                  <tr key={r.id} className="border-b">
                    <td className="py-1 px-2 text-xs"><bdi dir="ltr">{appDateTime(new Date(r.created_at))}</bdi></td>
                    <td className="py-1 px-2">{t(`wallet.m_${r.method === "bank_transfer" ? "bank" : r.method === "cash_deposit" ? "cash" : r.method === "mobile_money" ? "mobile" : "other"}`)}</td>
                    <td className="py-1 px-2"><bdi dir="auto">{r.reference || "—"}</bdi></td>
                    <td className="py-1 px-2 text-end"><bdi dir="ltr">{r.amount.toLocaleString()}</bdi></td>
                    <td className="py-1 px-2">
                      <Badge className={STATUS_TONE[r.status]} variant="secondary">{r.status}</Badge>
                      {r.status === "rejected" && r.reject_reason && (
                        <div className="text-xs text-rose-600 mt-1">{r.reject_reason}</div>
                      )}
                    </td>
                  </tr>
                ))}
                {topups.length === 0 && (
                  <tr><td colSpan={5} className="py-3 text-center text-muted-foreground">—</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("wallet.ledger")}</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y text-sm">
            {ledger.map((l: any) => (
              <li key={l.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium">{t(`wallet.kind_${l.kind}` as any, { defaultValue: l.kind })}</div>
                  <div className="text-xs text-muted-foreground truncate">{l.note || "—"}</div>
                </div>
                <div className="text-end">
                  <bdi dir="ltr" className={l.amount >= 0 ? "block text-emerald-600 font-medium" : "block text-rose-600 font-medium"}>
                    {l.amount >= 0 ? "+" : ""}{l.amount.toLocaleString()}
                  </bdi>
                  <bdi dir="ltr" className="block text-xs text-muted-foreground">{appDateTime(new Date(l.created_at))}</bdi>
                </div>
              </li>
            ))}
            {ledger.length === 0 && <li className="py-3 text-center text-muted-foreground">—</li>}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
