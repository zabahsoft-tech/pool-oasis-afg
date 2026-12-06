import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, Users, UserCog } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { isLimitReached } from "@/lib/billing";
import { usePlanBilling } from "@/hooks/usePlanBilling";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

export function PlanLimitNotice({
  resource,
  tenantId,
}: {
  resource: "staff" | "customers";
  tenantId?: string;
}) {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const { data, isLoading } = usePlanBilling(tenantId);
  const isOwner = roles.includes("tenant_admin") || roles.includes("super_admin");

  if (isLoading) return <Skeleton className="h-20 w-full" />;
  if (!data) return null;

  const staff = resource === "staff";
  const used = staff ? data.staff_used : data.customers_used;
  const cap = staff ? data.staff_cap : data.customer_cap;
  const reached = isLimitReached(used, cap);
  const Icon = staff ? UserCog : Users;
  const percentage = cap === null ? 0 : Math.min(100, Math.round((used / Math.max(cap, 1)) * 100));

  return (
    <div className={reached ? "rounded-xl border border-destructive/30 bg-destructive/5 p-4" : "rounded-xl border bg-card p-4"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={reached ? "rounded-lg bg-destructive/10 p-2 text-destructive" : "rounded-lg bg-primary/10 p-2 text-primary"}>
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-medium">
              {t(staff ? "billing.staffUsage" : "billing.customerUsage")}
            </div>
            <div className="text-xs text-muted-foreground">
              {t("billing.planUsage", { plan: data.effective_plan_name })}
              {staff && data.effective_plan_code === "free" ? ` · ${t("billing.ownerIncluded")}` : ""}
            </div>
          </div>
        </div>
        <bdi dir="ltr" className="text-sm font-semibold">{used} / {cap ?? "∞"}</bdi>
      </div>
      {cap !== null && <Progress value={percentage} className="mt-3 h-1.5" />}
      {reached && (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-destructive">
            {t(
              data.effective_plan_code === "pro"
                ? staff ? "billing.staffLimitReachedPro" : "billing.customerLimitReachedPro"
                : staff ? "billing.staffLimitReached" : "billing.customerLimitReached",
              { cap },
            )}
          </p>
          {isOwner ? (
            <Link to="/app/wallet?upgrade=1" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              {t("billing.viewUpgrade")}<ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
            </Link>
          ) : (
            <p className="text-xs text-muted-foreground">{t("billing.askOwnerUpgrade")}</p>
          )}
        </div>
      )}
    </div>
  );
}
