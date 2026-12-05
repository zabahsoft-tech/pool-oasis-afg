import { useTranslation } from "react-i18next";

type Entry = { name?: string; value?: number | string; color?: string };

export function MoneyTooltip({ active, payload, label }: { active?: boolean; payload?: Entry[]; label?: string }) {
  const { t, i18n } = useTranslation();
  if (!active || !payload?.length) return null;
  const money = (value: number | string | undefined) => `${Number(value ?? 0).toLocaleString(i18n.language)} AFN`;
  return (
    <div className="min-w-36 rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg">
      {label && <p className="mb-2 text-xs font-medium text-muted-foreground"><bdi>{label}</bdi></p>}
      <div className="space-y-1.5">
        {payload.map((entry, index) => (
          <div key={`${entry.name}-${index}`} className="flex items-center justify-between gap-5 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color ?? "var(--primary)" }} />
              {entry.name || t("charts.amount")}
            </span>
            <bdi className="font-semibold">{money(entry.value)}</bdi>
          </div>
        ))}
      </div>
    </div>
  );
}
