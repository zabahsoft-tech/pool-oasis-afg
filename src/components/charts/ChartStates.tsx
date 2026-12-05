import type { ReactNode } from "react";
import { AlertCircle, BarChart3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  loading?: boolean;
  error?: boolean;
  empty?: boolean;
  onRetry?: () => void;
  children: ReactNode;
  className?: string;
};

export function ChartState({ loading, error, empty, onRetry, children, className = "h-64" }: Props) {
  const { t } = useTranslation();
  if (loading) return <Skeleton className={`w-full rounded-xl ${className}`} />;
  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-xl border border-dashed text-center ${className}`}>
        <AlertCircle className="h-7 w-7 text-destructive" />
        <p className="mt-3 text-sm text-muted-foreground">{t("charts.loadError")}</p>
        {onRetry && <Button className="mt-3" variant="outline" size="sm" onClick={onRetry}>{t("charts.retry")}</Button>}
      </div>
    );
  }
  if (empty) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 text-center ${className}`}>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><BarChart3 className="h-5 w-5" /></div>
        <p className="mt-3 max-w-xs px-4 text-sm text-muted-foreground">{t("charts.noData")}</p>
      </div>
    );
  }
  return <div className={className} role="img">{children}</div>;
}
