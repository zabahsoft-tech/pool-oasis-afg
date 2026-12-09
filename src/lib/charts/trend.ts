import { appDate } from '@/lib/dates/calendar';
export type SaleTrendPoint = { total: number; created_at: string };
export type RevenueTrendPoint = { key: string; d: string; label: string; v: number };

export function localDateKey(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildRevenueTrend(
  sales: SaleTrendPoint[],
  start: Date,
  days = 14,
  locale = "en",
): RevenueTrendPoint[] {
  const first = new Date(start);
  first.setHours(0, 0, 0, 0);
  const totals = new Map<string, number>();
  for (let i = 0; i < days; i++) {
    totals.set(localDateKey(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)), 0);
  }
  for (const sale of sales) {
    const key = localDateKey(sale.created_at);
    if (totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + Number(sale.total || 0));
  }
  return [...totals.entries()].map(([key, value]) => {
    const date = new Date(`${key}T12:00:00`);
    const label = appDate(date, locale, { month: "short", day: "numeric" });
    return { key, d: label, label, v: value };
  });
}

export function hasChartValues<T>(rows: T[], keys: (keyof T)[]) {
  return rows.some((row) => keys.some((key) => Number(row[key] ?? 0) !== 0));
}
