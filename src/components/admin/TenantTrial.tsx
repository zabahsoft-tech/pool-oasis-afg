import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { appDateTime } from "@/lib/dates/calendar";
import { tenantTrial } from "@/lib/tenantTrial";

export function TenantTrial({ endsAt }: { endsAt: string | null | undefined }) {
  const { t, i18n } = useTranslation();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const trial = tenantTrial(endsAt, now);
  if (trial.status === "none") return <span className="text-xs text-muted-foreground">{t("tenantTrial.none")}</span>;
  return (
    <div className="space-y-1 text-start">
      <Badge variant={trial.status === "expired" ? "destructive" : "secondary"}>
        {t(`tenantTrial.${trial.status}`)}
      </Badge>
      {trial.status === "active" && <div className="text-xs font-medium">{t("tenantTrial.remaining", { days: trial.daysLeft.toLocaleString(i18n.language) })}</div>}
      <div className="text-xs text-muted-foreground whitespace-nowrap">
        {t("tenantTrial.ends")}: <bdi>{appDateTime(trial.endsAt, i18n.language)}</bdi>
      </div>
    </div>
  );
}