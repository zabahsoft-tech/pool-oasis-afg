import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { usePlanBilling } from "@/hooks/usePlanBilling";

export function PlanExpirationBanner() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const { data } = usePlanBilling();
  if (!data?.read_only) return null;

  const canRenew = roles.includes("tenant_admin") || roles.includes("super_admin");
  return (
    <div role="alert" className="border-b border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive">
      <div className="flex flex-wrap items-center justify-center gap-2 text-center text-sm">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="font-medium">{t("billing.expiredTitle")}</span>
        <span className="text-muted-foreground">{t("billing.expiredReadOnly")}</span>
        {canRenew && (
          <Link to="/app/wallet?upgrade=1" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            {t("billing.renewNow")}<ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
          </Link>
        )}
      </div>
    </div>
  );
}
