import { describe, expect, it } from 'bun:test';
import { dayStatus, workedMinutes, formatHours } from '../src/lib/hr/attendanceStatus';
const rec = (o: Partial<{ clock_in: string; clock_out: string | null; late_minutes: number; early_minutes: number }> = {}) => ({ clock_in: '2026-12-08T04:00:00Z', clock_out: null, late_minutes: 0, early_minutes: 0, ...o });
describe('attendance day status', () => {
  it('open record today is working', () => expect(dayStatus({ rec: rec(), date: '2026-12-08', today: '2026-12-08', now: new Date('2026-12-08T08:00:00Z') })).toBe('working'));
  it('open record on a past day is missing clock out', () => expect(dayStatus({ rec: rec(), date: '2026-12-07', today: '2026-12-08' })).toBe('missingOut'));
  it('open record after shift end is missing clock out', () => expect(dayStatus({ rec: rec(), date: '2026-12-08', today: '2026-12-08', shiftEnd: new Date('2026-12-08T12:00:00Z'), now: new Date('2026-12-08T13:00:00Z') })).toBe('missingOut'));
  it('left early', () => expect(dayStatus({ rec: rec({ clock_out: '2026-12-08T10:00:00Z', early_minutes: 30 }), date: '2026-12-08', today: '2026-12-08' })).toBe('early'));
  it('finished', () => expect(dayStatus({ rec: rec({ clock_out: '2026-12-08T12:00:00Z' }), date: '2026-12-08', today: '2026-12-08' })).toBe('finished'));
  it('scheduled past day without record is absent', () => expect(dayStatus({ scheduled: true, date: '2026-12-07', today: '2026-12-08' })).toBe('absent'));
  it('on leave wins over absent', () => expect(dayStatus({ scheduled: true, onLeave: true, date: '2026-12-07', today: '2026-12-08' })).toBe('onLeave'));
  it('worked minutes', () => { expect(workedMinutes(rec({ clock_out: '2026-12-08T12:30:00Z' }))).toBe(510); expect(formatHours(510)).toBe('8:30'); });
});
import { isStaleOpen, shiftEndAt } from '../src/lib/hr/attendanceStatus';
describe('overnight shifts and forgotten clock-outs', () => {
  it('night shift ends the next day', () => expect(shiftEndAt('2026-12-08', '22:00', '06:00').getDate()).toBe(9));
  it('day shift ends the same day', () => expect(shiftEndAt('2026-12-08', '08:00', '16:00').getDate()).toBe(8));
  it('overnight session started 10 hours ago is still working', () => expect(dayStatus({ rec: rec({ clock_in: '2026-12-08T20:00:00Z' }), date: '2026-12-08', today: '2026-12-09', now: new Date('2026-12-09T06:00:00Z') })).toBe('working'));
  it('session open over 20 hours is a forgotten clock-out', () => expect(isStaleOpen({ clock_in: '2026-12-08T04:00:00Z', clock_out: null }, new Date('2026-12-09T01:00:00Z'))).toBe(true));
});
