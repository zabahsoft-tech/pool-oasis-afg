export type CalendarSystem = 'gregory' | 'persian';
export type DateLanguage = 'en' | 'fa' | 'ps';
export const DEFAULT_CALENDARS: Record<DateLanguage, CalendarSystem> = { en: 'gregory', fa: 'persian', ps: 'persian' };
let tenantPreferences: Record<DateLanguage, CalendarSystem> = { ...DEFAULT_CALENDARS };
let calendarTenant: string | null = null;
export function normalizeCalendarPreferences(saved: unknown): Record<DateLanguage, CalendarSystem> {
  const result = { ...DEFAULT_CALENDARS };
  if (!saved || typeof saved !== 'object') return result;
  for (const lang of ['en', 'fa', 'ps'] as const) {
    const choice = (saved as Record<string, unknown>)[lang];
    if (choice === 'gregory' || choice === 'persian') result[lang] = choice;
  }
  return result;
}
export function setTenantCalendarPreferences(tenantId: string | null, saved: unknown): boolean {
  const next = tenantId ? normalizeCalendarPreferences(saved) : { ...DEFAULT_CALENDARS };
  const changed = tenantId !== calendarTenant || JSON.stringify(next) !== JSON.stringify(tenantPreferences);
  calendarTenant = tenantId; tenantPreferences = next;
  return changed;
}
export const SOLAR_MONTHS = {
  en: ['Hamal', 'Sawr', 'Jawza', 'Saratan', 'Asad', 'Sonbola', 'Mizan', 'Aqrab', 'Qaws', 'Jadi', 'Dalw', 'Hoot'],
  fa: ['حمل', 'ثور', 'جوزا', 'سرطان', 'اسد', 'سنبله', 'میزان', 'عقرب', 'قوس', 'جدی', 'دلو', 'حوت'],
  ps: ['وری', 'غویی', 'غبرګولی', 'چنګاښ', 'زمری', 'وږی', 'تله', 'لړم', 'لیندۍ', 'مرغومی', 'سلواغه', 'کب'],
};
const PS_GREGORIAN = ['جنوري', 'فبروري', 'مارچ', 'اپرېل', 'مې', 'جون', 'جولای', 'اګست', 'سپتمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
export function dateLanguage(language?: string): DateLanguage {
  const base = (language ?? activeDateLanguage()).split('-')[0];
  return base === 'en' || base === 'ps' ? base : 'fa';
}
export function activeDateLanguage(): string {
  if (typeof document !== 'undefined' && document.documentElement.lang) return document.documentElement.lang;
  return 'en';
}
export function readCalendarPreferences(): Record<DateLanguage, CalendarSystem> {
  return { ...tenantPreferences };
}
export function calendarFor(language?: string): CalendarSystem { return readCalendarPreferences()[dateLanguage(language)]; }
export function parseDate(value: Date | string | number): Date {
  if (value instanceof Date) return value;
  // A date-only value is a local civil day, not a UTC timestamp.
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00`);
  return new Date(value);
}
export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function calendarParts(value: Date | string | number, calendar: CalendarSystem = 'persian', timeZone?: string) {
  const parts = new Intl.DateTimeFormat('en-US-u-nu-latn', { calendar, year: 'numeric', month: 'numeric', day: 'numeric', timeZone }).formatToParts(parseDate(value));
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0);
  return { year: get('year'), month: get('month'), day: get('day') };
}
export function appDate(value: Date | string | number, language?: string, options: Intl.DateTimeFormatOptions = {}): string {
  const date = parseDate(value);
  if (!Number.isFinite(date.getTime())) return '—';
  const lang = dateLanguage(language);
  const calendar = calendarFor(language);
  const locale = lang === 'en' ? 'en-GB' : lang === 'ps' ? 'ps-AF' : 'fa-AF';
  const opts: Intl.DateTimeFormatOptions = Object.keys(options).length ? { ...options, calendar } : { year: 'numeric', month: 'short', day: 'numeric', calendar };
  opts.numberingSystem = lang === 'en' ? 'latn' : 'arabext';
  const parts = new Intl.DateTimeFormat(locale, opts).formatToParts(date);
  // Intl Persian month names are Iranian, and Chromium can fall back to English for Pashto.
  const numericMonth = calendarParts(date, calendar, options.timeZone).month;
  return parts.map((p, index) => {
    if (p.type === 'era' || (p.type === 'literal' && !options.era && (parts[index - 1]?.type === 'era' || parts[index + 1]?.type === 'era'))) return '';
    if (p.type === 'weekday' && lang === 'ps') {
      const weekday = new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: options.timeZone }).format(date);
      return ({ Sunday: 'یکشنبه', Monday: 'دوشنبه', Tuesday: 'سه‌شنبه', Wednesday: 'چهارشنبه', Thursday: 'پنجشنبه', Friday: 'جمعه', Saturday: 'شنبه' } as Record<string, string>)[weekday] ?? p.value;
    }
    if (p.type !== 'month' || /^\p{Number}+$/u.test(p.value)) return p.value;
    return calendar === 'persian' ? SOLAR_MONTHS[lang][numericMonth - 1] : lang === 'ps' ? PS_GREGORIAN[numericMonth - 1] : p.value;
  }).join('').trim();
}
export function appDateTime(value: Date | string | number, language?: string, options: Intl.DateTimeFormatOptions = {}): string {
  return appDate(value, language, Object.keys(options).length ? options : { dateStyle: 'medium', timeStyle: 'short' });
}
export function appDateFormatter(language?: string, options: Intl.DateTimeFormatOptions = {}) {
  return { format: (value: Date | string | number) => appDate(value, language, options) };
}
export function appDatePattern(value: Date | string | number, pattern: string, language?: string) {
  const date = parseDate(value);
  if (!Number.isFinite(date.getTime())) return '—';
  const p = calendarParts(date, calendarFor(language));
  const pad = (n: number) => String(n).padStart(2, '0');
  return pattern.replace(/YYYY|MM|DD|HH|mm|ss/g, token => ({ YYYY: String(p.year), MM: pad(p.month), DD: pad(p.day), HH: pad(date.getHours()), mm: pad(date.getMinutes()), ss: pad(date.getSeconds()) }[token] ?? token));
}
// Saved financial months retain their authoritative boundaries; Solar users see the exact range.
export function accountingPeriodLabel(year: number, month: number, language?: string): string {
  const first = new Date(year, month - 1, 1, 12);
  if (calendarFor(language) === 'gregory') return appDate(first, language, { year: 'numeric', month: 'long' });
  const last = new Date(year, month, 0, 12);
  return `${appDate(first, language)} – ${appDate(last, language)}`;
}
