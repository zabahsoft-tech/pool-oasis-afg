import { appDate, calendarFor } from '../dates/calendar';
// Never split a locked legacy period into invented monthly allocations.
export function isCalendarMonth(start: string, end: string) {
  const first = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime())) return false;
  const expectedEnd = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  return first.getUTCDate() === 1 && last.getTime() === expectedEnd.getTime();
}

export function partnerPeriodLabel(start: string, end: string, language: string) {
  const monthly = isCalendarMonth(start, end) && calendarFor(language) === 'gregory';
  const options: Intl.DateTimeFormatOptions = { timeZone: 'UTC', month: 'long', year: 'numeric', ...(monthly ? {} : { day: 'numeric' }) };
  const first = appDate(`${start}T00:00:00Z`, language, options);
  return monthly ? first : `${first} – ${appDate(`${end}T00:00:00Z`, language, options)}`;
}