import { afterEach, expect, it } from 'bun:test';
import { renderTemplate } from '../src/lib/docs/render';
import { accountingPeriodLabel, setTenantCalendarPreferences } from '../src/lib/dates/calendar';
afterEach(() => setTenantCalendarPreferences(null, null));
it('prints document dates in the chosen calendar without altering source dates', () => {
  setTenantCalendarPreferences('pool', { en: 'persian' });
  const source = { membership: { expires_at: '2026-12-09' } };
  expect(renderTemplate('{{format membership.expires_at "YYYY-MM-DD"}}', source)).toBe('1405-09-18');
  expect(source.membership.expires_at).toBe('2026-12-09');
});
it('prints an exact saved-period range through the calendar-aware label', () => {
  setTenantCalendarPreferences('pool', { en: 'persian' });
  expect(renderTemplate('{{period.label}}', { period: { year: 2026, month: 11 } })).toBe(accountingPeriodLabel(2026, 11, 'en'));
});
