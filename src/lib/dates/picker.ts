import { newDate } from 'date-fns-jalali';
import { calendarParts, type CalendarSystem } from './calendar';

// Navigate civil calendar months while retaining ISO dates at the form boundary.
export function pickerMonth(year: number, month: number, calendar: CalendarSystem): Date {
  return calendar === 'persian' ? newDate(year, month - 1, 1) : new Date(year, month - 1, 1, 12);
}
export function movePickerMonth(date: Date, offset: number, calendar: CalendarSystem): Date {
  const parts = calendarParts(date, calendar);
  const index = parts.year * 12 + parts.month - 1 + offset;
  return pickerMonth(Math.floor(index / 12), (index % 12 + 12) % 12 + 1, calendar);
}
export function pickerMonthAllowed(date: Date, min?: Date, max?: Date, calendar: CalendarSystem = 'gregory'): boolean {
  const index = (value: Date) => { const parts = calendarParts(value, calendar); return parts.year * 12 + parts.month; };
  return (!min || index(date) >= index(min)) && (!max || index(date) <= index(max));
}
