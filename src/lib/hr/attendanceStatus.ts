export type DayStatus = 'working' | 'late' | 'early' | 'finished' | 'missingOut' | 'onLeave' | 'absent' | 'notYet' | 'off';
export type AttRec = { clock_in: string; clock_out: string | null; late_minutes: number; early_minutes: number };

/** Minutes worked; open records count until `now`. */
export function workedMinutes(r: Pick<AttRec, 'clock_in' | 'clock_out'>, now = new Date()): number {
  const end = r.clock_out ? new Date(r.clock_out) : now;
  return Math.max(0, Math.round((end.getTime() - new Date(r.clock_in).getTime()) / 60000));
}
export const formatHours = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

/** Status for one staff member on `date` (YYYY-MM-DD). `shiftEnd` is a local Date for the shift end, if scheduled. */
export function dayStatus(opts: { rec?: AttRec; onLeave?: boolean; scheduled?: boolean; date: string; today: string; shiftEnd?: Date; now?: Date }): DayStatus {
  const { rec, onLeave, scheduled, date, today, shiftEnd, now = new Date() } = opts;
  if (rec) {
    if (!rec.clock_out) return isStaleOpen(rec, now) || (shiftEnd && now > shiftEnd) ? 'missingOut' : rec.late_minutes > 0 ? 'late' : 'working';
    if (rec.early_minutes > 0) return 'early';
    return rec.late_minutes > 0 ? 'late' : 'finished';
  }
  if (onLeave) return 'onLeave';
  if (scheduled) return date < today || (shiftEnd && now > shiftEnd) ? 'absent' : 'notYet';
  return 'off';
}

/** An open session older than this is a forgotten clock-out; younger ones (e.g. overnight shifts) can still be closed. */
export const OPEN_SESSION_HOURS = 20;
export const isStaleOpen = (r: Pick<AttRec, 'clock_in' | 'clock_out'>, now = new Date()) =>
  !r.clock_out && now.getTime() - new Date(r.clock_in).getTime() > OPEN_SESSION_HOURS * 3600000;
/** Local shift end for `date`; shifts whose end is not after their start finish the next day. */
export function shiftEndAt(date: string, start: string, end: string): Date {
  const d = new Date(`${date}T${end.slice(0, 5)}`);
  if (end.slice(0, 5) <= start.slice(0, 5)) d.setDate(d.getDate() + 1);
  return d;
}
