// Pure HR helpers shared by the HR pages and tests. Server RPCs remain authoritative for payroll.
export type DayHours = { day: number; open: boolean; from: string; to: string };
export type LeaveType = 'annual' | 'sick' | 'unpaid' | 'other';

export const DEFAULT_HOURS: DayHours[] = [0,1,2,3,4,5,6].map((day) => ({ day, open: day !== 5, from: '08:00', to: '20:00' }));

export const toMinutes = (t: string) => { const [h, m] = t.slice(0, 5).split(':').map(Number); return h * 60 + (m || 0); };
export const fromMinutes = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

/** Earliest opening and latest closing across open days. */
export function hoursSpan(hours: DayHours[]) {
  const open = hours.filter((h) => h.open);
  if (!open.length) return null;
  return { from: Math.min(...open.map((h) => toMinutes(h.from))), to: Math.max(...open.map((h) => toMinutes(h.to))) };
}

/** Suggest morning / evening / full-day shifts from the pool opening hours. */
export function suggestShifts(hours: DayHours[]) {
  const span = hoursSpan(hours);
  if (!span || span.to <= span.from) return [];
  const mid = span.from + Math.round((span.to - span.from) / 2 / 30) * 30;
  return [
    { key: 'morning', start: fromMinutes(span.from), end: fromMinutes(mid) },
    { key: 'evening', start: fromMinutes(mid), end: fromMinutes(span.to) },
    { key: 'full', start: fromMinutes(span.from), end: fromMinutes(span.to) },
  ];
}

/** A shift fits when it starts and ends within the opening hours of the given weekday. */
export function shiftFitsDay(hours: DayHours[], day: number, start: string, end: string) {
  const h = hours.find((x) => x.day === day);
  if (!h || !h.open) return false;
  return toMinutes(start) >= toMinutes(h.from) && toMinutes(end) <= toMinutes(h.to) && toMinutes(end) > toMinutes(start);
}

export function leaveDays(start: string, end: string) {
  const a = Date.parse(`${start}T00:00:00Z`), b = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

export function leaveRemaining(allowed: number, approved: { leave_type: string; starts_on: string; ends_on: string; status: string }[], type: LeaveType, year: number) {
  const ys = `${year}-01-01`, ye = `${year}-12-31`;
  const used = approved.filter((l) => l.status === 'approved' && l.leave_type === type && l.ends_on >= ys && l.starts_on <= ye)
    .reduce((s, l) => s + leaveDays(l.starts_on < ys ? ys : l.starts_on, l.ends_on > ye ? ye : l.ends_on), 0);
  return Math.max(0, allowed - used);
}

/** Final pay never goes below zero after a manual adjustment. */
export const netPay = (beforeAdjustment: number, adjustment: number) => Math.max(0, Math.round(beforeAdjustment + adjustment));

/** Absence deduction: day rate = base / working days, or a fixed amount per absent day. */
export function absenceDeduction(base: number, workingDays: number, absentDays: number, mode: 'day' | 'fixed', fixed: number) {
  return Math.round(mode === 'fixed' ? absentDays * fixed : absentDays * (base / Math.max(workingDays, 1)));
}

export function weekStart(d: Date, firstDay = 6) {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const diff = (x.getUTCDay() - firstDay + 7) % 7;
  x.setUTCDate(x.getUTCDate() - diff);
  return x;
}
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };
