import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Wrench, RefreshCw, Clock } from "lucide-react";
import type { MaintenanceStatus } from "@/lib/maintenance/useMaintenance";

function timeLeft(eta: string) {
  const ms = new Date(eta).getTime() - Date.now();
  if (ms <= 0) return null;
  const m = Math.floor(ms / 60_000);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h > 0) return `${h}h ${mm}m`;
  return `${m}m`;
}

export function MaintenanceScreen({
  status,
  onRetry,
  isRefetching,
}: {
  status: MaintenanceStatus;
  onRetry: () => void;
  isRefetching: boolean;
}) {
  const { t } = useTranslation();
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const remaining = status.eta ? timeLeft(status.eta) : null;
  const etaDate = status.eta ? new Date(status.eta) : null;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-gradient-to-br from-background via-background to-primary/5 p-6">
      <div className="w-full max-w-md text-center space-y-6">
        <div className="mx-auto h-20 w-20 rounded-full bg-primary/10 grid place-items-center">
          <Wrench className="h-9 w-9 text-primary animate-pulse" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {status.title || t("maintenance.title", "We'll be right back")}
          </h1>
          <p className="text-muted-foreground whitespace-pre-line">
            {status.message ||
              t(
                "maintenance.message",
                "AquaPool is undergoing scheduled maintenance. Thanks for your patience.",
              )}
          </p>
        </div>

        {etaDate && (
          <div className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm">
            <Clock className="h-3.5 w-3.5" />
            {remaining
              ? t("maintenance.backIn", "Back in ~{{time}}", { time: remaining })
              : t("maintenance.backShortly", "Back any moment now")}
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{etaDate.toLocaleTimeString()}</span>
          </div>
        )}

        <Button onClick={onRetry} disabled={isRefetching} variant="outline">
          <RefreshCw className={`h-4 w-4 me-2 ${isRefetching ? "animate-spin" : ""}`} />
          {t("maintenance.checkAgain", "Check again")}
        </Button>

        <p className="text-xs text-muted-foreground">
          <a href="/auth" className="underline">{t("maintenance.signIn", "Admin sign in")}</a>
        </p>
      </div>
    </div>
  );
}
