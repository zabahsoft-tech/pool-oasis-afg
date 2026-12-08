import { describe, it, expect } from 'bun:test';
import { monthsToDeclare, canMove } from '@/lib/partners/accounts';

describe('monthly dividends', () => {
  it('first declaration offers only last finished month', () => {
    expect(monthsToDeclare(null, new Date(Date.UTC(2026, 11, 8)))).toEqual([{ year: 2026, month: 11 }]);
  });
  it('never offers the current month', () => {
    const months = monthsToDeclare('2026-12-01', new Date(Date.UTC(2026, 11, 8)));
    expect(months).toEqual([]);
  });
  it('lists every pending month in order without skipping', () => {
    expect(monthsToDeclare('2026-09-01', new Date(Date.UTC(2026, 11, 8)))).toEqual([{ year: 2026, month: 9 }, { year: 2026, month: 10 }, { year: 2026, month: 11 }]);
  });
  it('January rolls back to December of previous year', () => {
    expect(monthsToDeclare(null, new Date(Date.UTC(2027, 0, 5)))).toEqual([{ year: 2026, month: 12 }]);
  });
});

describe('account transfers', () => {
  it('cannot move more than the balance including fee', () => {
    expect(canMove(500, 490, 10)).toBe(true);
    expect(canMove(500, 491, 10)).toBe(false);
  });
});
