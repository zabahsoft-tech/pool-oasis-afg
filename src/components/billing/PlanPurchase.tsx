import { appDate } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Crown, ShieldCheck, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { callTenantBilling, priceForPeriod, quotePlan, type BillingPeriod, type Plan, type PurchaseResult } from "@/lib/billing";
import { usePlanBilling } from "@/hooks/usePlanBilling";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const FEATURE_LABELS = ["pos", "lockers", "sessions", "insights", "accounting"] as const;

export function PlanPurchase() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { data: overview, isLoading, error, refetch } = usePlanBilling();
  const [period, setPeriod] = useState<BillingPeriod>("monthly");
  const [selected, setSelected] = useState<Plan | null>(null);

  const { data: plans = [], isLoading: plansLoading } = useQuery<Plan[]>({
    queryKey: ["tenant-available-plans"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select("*").order("monthly_fee");
      if (error) throw error;
      return (data ?? []) as Plan[];
    },
  });

  const purchase = useMutation({
    mutationFn: async ({ plan, billingPeriod }: { plan: Plan; billingPeriod: BillingPeriod }) =>
      callTenantBilling<PurchaseResult>({ action: "purchase", plan_id: plan.id, period: billingPeriod }),
    onSuccess: (result) => {
      toast.success(t("billing.purchaseSuccess", { plan: result.plan_code }));
      setSelected(null);
      qc.invalidateQueries({ queryKey: ["tenant-billing"] });
      qc.invalidateQueries({ queryKey: ["wallet"] });
      qc.invalidateQueries({ queryKey: ["ledger"] });
      qc.invalidateQueries({ queryKey: ["plan-features"] });
    },
    onError: (cause) => {
      const code = cause instanceof Error ? cause.message : String(cause);
      toast.error(t(`billing.errors.${code}`, { defaultValue: code }));
    },
  });

  const quote = useMemo(
    () => selected && overview ? quotePlan(selected, period, overview) : null,
    [selected, period, overview],
  );

  const planName = (plan: Plan) =>
    ["free", "pro", "enterprise"].includes(plan.code)
      ? t(`superAdmin.planName.${plan.code}`, plan.name)
      : plan.name;

  if (isLoading || plansLoading) {
    return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full" /></div>;
  }
  if (error || !overview) {
    return (
      <Card><CardContent className="py-8 text-center space-y-3">
        <p className="text-sm text-destructive">{t("billing.loadError")}</p>
        <Button variant="outline" onClick={() => refetch()}>{t("staffPage.retry")}</Button>
      </CardContent></Card>
    );
  }

  const balance = overview.wallet_balance;
  const currency = overview.currency;

  return (
    <div id="plans" className="space-y-4">
      <Card className="overflow-hidden border-primary/20">
        <CardHeader className="surface-glass border-b">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg"><Crown className="h-5 w-5 text-primary" />{t("billing.chooseTitle")}</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">{t("billing.chooseSubtitle")}</p>
            </div>
            <div className="text-end">
              <Badge variant={overview.expired ? "destructive" : "secondary"}>{t(`superAdmin.planName.${overview.plan_code}`, overview.plan_name)}</Badge>
              <div className="mt-1 text-xs text-muted-foreground">
                {overview.paid_until
                  ? `${t(overview.expired ? "billing.expiredOn" : "billing.paidThrough")}: ${appDate(new Date(overview.paid_until), i18n.language)}`
                  : t("billing.noExpiry")}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs value={period} onValueChange={(value) => setPeriod(value as BillingPeriod)}>
              <TabsList>
                <TabsTrigger value="monthly">{t("billing.monthly")}</TabsTrigger>
                <TabsTrigger value="annual">{t("billing.annual")}</TabsTrigger>
              </TabsList>
            </Tabs>
            <Badge variant="outline" className="border-primary/30 text-primary">{t("billing.annualHint")}</Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => {
              const amount = priceForPeriod(plan, period);
              const isCurrent = overview.plan_id === plan.id;
              const savings = plan.monthly_fee * plan.annual_free_months;
              return (
                <Card key={plan.id} className={isCurrent ? "relative border-primary/50 shadow-sm" : "relative"}>
                  {plan.code === "pro" && <Badge className="absolute -top-2 end-4">{t("billing.recommended")}</Badge>}
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between gap-2 text-base">
                      {planName(plan)}
                      {isCurrent && <Badge variant="outline">{overview.expired ? t("billing.expiredBadge") : t("billing.current")}</Badge>}
                    </CardTitle>
                    <div className="pt-2">
                      <bdi dir="ltr" className="text-2xl font-bold">{amount.toLocaleString(i18n.language)} {currency}</bdi>
                      <div className="text-xs text-muted-foreground">/ {t(period === "annual" ? "billing.year" : "billing.month")}</div>
                      {period === "annual" && savings > 0 && <div className="mt-1 text-xs font-medium text-primary">{t("billing.saveAmount", { amount: savings.toLocaleString(i18n.language), currency })}</div>}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" />{t("billing.staffLimit", { count: plan.staff_cap ?? "∞" })}</li>
                      <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" />{t("billing.customerLimit", { count: plan.customer_cap ?? "∞" })}</li>
                      {FEATURE_LABELS.map((key) => (
                        <li key={key} className={plan.features?.[key] === false ? "hidden" : "flex items-center gap-2"}>
                          <Check className="h-4 w-4 text-primary" />{t(`features.${key}`, { defaultValue: key })}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="w-full"
                      variant={isCurrent ? "outline" : "default"}
                      onClick={() => setSelected(plan)}
                      disabled={purchase.isPending}
                    >
                      {isCurrent ? t("billing.renewOrExtend") : plan.monthly_fee === 0 ? t("billing.switchFree") : t("billing.choosePlan")}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={!!selected} onOpenChange={(open) => !open && !purchase.isPending && setSelected(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{selected ? t("billing.confirmTitle", { plan: planName(selected) }) : null}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>{t("billing.confirmDescription", { period: t(period === "annual" ? "billing.annual" : "billing.monthly") })}</p>
                {selected && quote && (
                  <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
                    <div className="flex justify-between gap-3"><span>{t("billing.charge")}</span><bdi dir="ltr" className="font-semibold">{quote.amount.toLocaleString(i18n.language)} {currency}</bdi></div>
                    <div className="flex justify-between gap-3"><span>{t("billing.availableBalance")}</span><bdi dir="ltr">{balance.toLocaleString(i18n.language)} {currency}</bdi></div>
                    <div className="flex justify-between gap-3"><span>{t("billing.balanceAfter")}</span><bdi dir="ltr">{quote.amount <= balance ? `${(balance - quote.amount).toLocaleString(i18n.language)} ${currency}` : "—"}</bdi></div>
                    {quote.paidUntil && <div className="flex justify-between gap-3"><span>{t("billing.paidThrough")}</span><bdi dir="ltr">{appDate(new Date(quote.paidUntil), i18n.language)}</bdi></div>}
                  </div>
                )}
                {quote && quote.amount > balance && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-destructive">
                    <p className="font-medium">{t("billing.insufficientTitle")}</p>
                    <p className="mt-1 text-xs">{t("billing.insufficientBody", { amount: (quote.amount - balance).toLocaleString(i18n.language), currency })}</p>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={purchase.isPending}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!selected || !quote || quote.amount > balance || purchase.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (selected) purchase.mutate({ plan: selected, billingPeriod: period });
              }}
            >
              <WalletCards className="me-2 h-4 w-4" />{purchase.isPending ? t("billing.processing") : t("billing.confirmPurchase")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>{t("billing.securePurchaseHint")}</p>
      </div>
    </div>
  );
}
