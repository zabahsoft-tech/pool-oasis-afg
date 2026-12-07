export type PeriodKey = "today" | "d7" | "d30" | "d90" | "custom";
const DAY = 86400000;
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const dateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Resolve a period to [start, end) plus the equally long previous period for comparison. */
export function resolvePeriod(key: PeriodKey, from?: string, to?: string, now = new Date()) {
  const today = startOfDay(now);
  const lengths: Record<Exclude<PeriodKey, "custom">, number> = { today: 1, d7: 7, d30: 30, d90: 90 };
  let start: Date; let end: Date;
  if (key === "custom" && from && to) {
    start = startOfDay(new Date(from + "T00:00:00"));
    end = new Date(startOfDay(new Date(to + "T00:00:00")).getTime() + DAY);
    if (end <= start) end = new Date(start.getTime() + DAY);
  } else {
    const n = lengths[key === "custom" ? "d7" : key];
    end = new Date(today.getTime() + DAY);
    start = new Date(end.getTime() - n * DAY);
  }
  const days = Math.round((end.getTime() - start.getTime()) / DAY);
  const prevStart = new Date(start.getTime() - days * DAY);
  return { start, end, prevStart, prevEnd: start, days };
}
