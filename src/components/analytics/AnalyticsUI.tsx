import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDown, ArrowUp, Info, Minus, BarChart3 } from "lucide-react";

export const fmtNum = (n: number, locale?: string) => new Intl.NumberFormat(locale === "en" ? "en" : "en", { maximumFractionDigits: 0 }).format(Math.round(n || 0));
export const fmtMoney = (n: number) => `${fmtNum(n)} ؋`;
export const pctDelta = (cur: number, prev: number) => (prev === 0 ? (cur === 0 ? 0 : null) : ((cur - prev) / prev) * 100);

/** Chart palette using theme tokens (oklch-safe). */
export const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
export const axisProps = { tick: { fontSize: 11, fill: "var(--muted-foreground)" }, axisLine: false, tickLine: false } as const;

export function Kpi({ label, value, delta, hint, icon, invert, loading }: {
  label: string; value: ReactNode; delta?: number | null; hint?: string; icon?: ReactNode; invert?: boolean; loading?: boolean;
}) {
  const { t } = useTranslation();
  const good = delta == null ? null : invert ? delta < 0 : delta > 0;
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">{icon}{label}</span>
          {hint && <Tooltip><TooltipTrigger aria-label={hint}><Info className="h-3.5 w-3.5" /></TooltipTrigger><TooltipContent className="max-w-56">{hint}</TooltipContent></Tooltip>}
        </div>
        {loading ? <Skeleton className="mt-2 h-8 w-24" /> : <div className="mt-1.5 text-2xl font-bold tracking-tight"><bdi>{value}</bdi></div>}
        {delta !== undefined && !loading && (
          <div className={`mt-1 flex items-center gap-1 text-xs ${good == null || delta === 0 ? "text-muted-foreground" : good ? "text-primary" : "text-destructive"}`}>
            {delta == null || delta === 0 ? <Minus className="h-3 w-3" /> : delta > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
            <bdi>{delta == null ? "—" : `${Math.abs(delta).toFixed(0)}%`}</bdi>
            <span className="text-muted-foreground">{t("analytics.vsPrev")}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ChartCard({ title, hint, action, children, className = "" }: { title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-2">
        <div><CardTitle className="text-base">{title}</CardTitle>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function Empty({ text, height = 220 }: { text?: string; height?: number }) {
  const { t } = useTranslation();
  return <div className="grid place-items-center rounded-lg border border-dashed text-center text-sm text-muted-foreground" style={{ height }}>
    <div><BarChart3 className="mx-auto mb-2 h-6 w-6 opacity-50" />{text ?? t("analytics.noData")}</div></div>;
}

export function ChartTooltip({ active, payload, label, money = true }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label != null && <div className="mb-1 font-medium text-popover-foreground"><bdi>{label}</bdi></div>}
      {payload.filter((p: any) => p.value != null).map((p: any) => (
        <div key={p.dataKey ?? p.name} className="flex items-center gap-2 text-muted-foreground">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          <span>{p.name}</span><bdi className="ms-auto font-semibold text-popover-foreground">{money ? fmtMoney(Number(p.value)) : fmtNum(Number(p.value))}</bdi>
        </div>
      ))}
    </div>
  );
}

/** Horizontal share bar row for ranked tables. */
export function ShareBar({ value, max }: { value: number; max: number }) {
  const w = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return <div className="h-1.5 w-full rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${w}%` }} /></div>;
}
