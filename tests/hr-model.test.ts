import { describe, it, expect } from 'bun:test';
import { absenceDeduction, leaveDays, leaveRemaining, netPay, shiftFitsDay, suggestShifts, DEFAULT_HOURS } from '../src/lib/hr/model';
describe('HR rules', () => {
  it('suggests shifts from opening hours', () => {
    expect(suggestShifts(DEFAULT_HOURS)).toEqual([
      { key: 'morning', start: '08:00', end: '14:00' }, { key: 'evening', start: '14:00', end: '20:00' }, { key: 'full', start: '08:00', end: '20:00' }]);
  });
  it('rejects shifts outside opening hours or on closed days', () => {
    expect(shiftFitsDay(DEFAULT_HOURS, 1, '07:00', '12:00')).toBe(false);
    expect(shiftFitsDay(DEFAULT_HOURS, 5, '08:00', '12:00')).toBe(false);
    expect(shiftFitsDay(DEFAULT_HOURS, 1, '08:00', '14:00')).toBe(true);
  });
  it('deducts one day salary per absence', () => {
    expect(absenceDeduction(26000, 26, 2, 'day', 0)).toBe(2000);
    expect(absenceDeduction(26000, 26, 2, 'fixed', 500)).toBe(1000);
  });
  it('counts leave days inclusively and tracks remaining balance', () => {
    expect(leaveDays('2026-12-01', '2026-12-03')).toBe(3);
    expect(leaveRemaining(20, [{ leave_type: 'annual', starts_on: '2026-12-01', ends_on: '2026-12-05', status: 'approved' }, { leave_type: 'annual', starts_on: '2026-11-01', ends_on: '2026-11-02', status: 'pending' }], 'annual', 2026)).toBe(15);
  });
  it('never pays below zero', () => { expect(netPay(1000, -1500)).toBe(0); expect(netPay(1000, 250)).toBe(1250); });
});
