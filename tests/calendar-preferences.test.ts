import { afterEach, describe, expect, it } from 'bun:test';
import { newDate } from 'date-fns-jalali';
import { appDate, appDatePattern, calendarFor, calendarParts, setTenantCalendarPreferences, normalizeCalendarPreferences, DEFAULT_CALENDARS, isoDate, readCalendarPreferences, accountingPeriodLabel } from '../src/lib/dates/calendar';
import { partnerPeriodLabel } from '../src/lib/partners/monthLabel';
afterEach(() => { setTenantCalendarPreferences(null, null); });
describe('language-specific calendars', () => {
  it('defaults English to AD without Solar fields', () => {
    expect(DEFAULT_CALENDARS.en).toBe('gregory');
    expect(calendarFor('en')).toBe('gregory');
    expect(appDatePattern('2026-12-09', 'YYYY-MM-DD', 'en')).toBe('2026-12-09');
  });
  it('defaults Dari to Solar without Gregorian fields', () => {
    expect(calendarFor('fa-AF')).toBe('persian');
    expect(appDatePattern('2026-12-09', 'YYYY-MM-DD', 'fa-AF')).toBe('1405-09-18');
  });
  it('defaults Pashto to Solar without Gregorian fields', () => {
    expect(calendarFor('ps')).toBe('persian');
    expect(appDatePattern('2026-12-09', 'YYYY-MM-DD', 'ps')).toBe('1405-09-18');
  });
  it('converts Solar New Year correctly without rewriting ISO dates', () => {
    const day = newDate(1405, 0, 1);
    expect(isoDate(day)).toBe('2026-03-21');
    expect(calendarParts(day)).toEqual({ year: 1405, month: 1, day: 1 });
  });
  it('keeps leap-year Esfand/Hoot day 30 distinct from next New Year', () => {
    expect(isoDate(newDate(1403, 11, 30))).toBe('2025-03-20');
    expect(isoDate(newDate(1404, 0, 1))).toBe('2025-03-21');
  });
  it('uses Afghan Solar month names for the same date in each language', () => {
    expect(appDate('2026-12-09', 'fa-AF')).toContain('قوس');
    expect(appDate('2026-12-09', 'ps')).toContain('لیندۍ');
    setTenantCalendarPreferences('pool', { en: 'persian' });
    expect(appDate('2026-12-09', 'en')).toContain('Qaws');
  });
  it('persists an independent override for each language', () => {
    setTenantCalendarPreferences('pool', { en: 'persian', fa: 'gregory', ps: 'persian' });
    expect(calendarFor('en')).toBe('persian');
    expect(appDatePattern('2026-12-09', 'YYYY-MM-DD', 'en')).toBe('1405-09-18');
    expect(calendarFor('fa-AF')).toBe('gregory');
    expect(appDatePattern('2026-12-09', 'YYYY-MM-DD', 'fa-AF')).toBe('2026-12-09');
    expect(calendarFor('ps')).toBe('persian');
  });
  it('ignores invalid saved choices and resets them when switching pools or signing out', () => {
    expect(normalizeCalendarPreferences({ en: 'unknown', fa: null })).toEqual(DEFAULT_CALENDARS);
    setTenantCalendarPreferences('pool-a', { en: 'persian' });
    expect(calendarFor('en')).toBe('persian');
    setTenantCalendarPreferences('pool-b', null);
    expect(readCalendarPreferences()).toEqual(DEFAULT_CALENDARS);
    setTenantCalendarPreferences(null, null);
    expect(readCalendarPreferences()).toEqual(DEFAULT_CALENDARS);
  });
  it('shows exact saved financial boundaries in Solar instead of inventing monthly allocations', () => {
    expect(accountingPeriodLabel(2026, 11, 'fa-AF')).toBe(`${appDate('2026-11-01', 'fa-AF')} – ${appDate('2026-11-30', 'fa-AF')}`);
    expect(partnerPeriodLabel('2026-11-01', '2026-12-06', 'ps')).toContain(' – ');
    expect(partnerPeriodLabel('2026-11-01', '2026-11-30', 'en')).toBe('November 2026');
  });
});
