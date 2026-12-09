import { describe, expect, it } from 'bun:test';
import { calendarParts, isoDate } from '../src/lib/dates/calendar';
import { movePickerMonth, pickerMonth, pickerMonthAllowed } from '../src/lib/dates/picker';
describe('Solar picker retains Gregorian database dates', () => {
  it('opens Qaws 1405 on its exact Gregorian first day', () => {
    expect(isoDate(pickerMonth(1405, 9, 'persian'))).toBe('2026-11-22');
  });
  it('moves across Solar New Year using Solar months', () => {
    const next = movePickerMonth(pickerMonth(1404, 12, 'persian'), 1, 'persian');
    expect(calendarParts(next)).toEqual({ year: 1405, month: 1, day: 1 });
    expect(isoDate(next)).toBe('2026-03-21');
  });
  it('allows the Solar month containing a Gregorian minimum date', () => {
    expect(pickerMonthAllowed(pickerMonth(1405, 9, 'persian'), new Date(2026, 11, 9), undefined, 'persian')).toBe(true);
    expect(pickerMonthAllowed(pickerMonth(1405, 8, 'persian'), new Date(2026, 11, 9), undefined, 'persian')).toBe(false);
  });
  it('retains AD navigation for English', () => {
    expect(isoDate(movePickerMonth(pickerMonth(2026, 12, 'gregory'), 1, 'gregory'))).toBe('2027-01-01');
  });
  it('allows the month containing a minimum day but blocks earlier months', () => {
    const min = new Date(2026, 11, 9);
    expect(pickerMonthAllowed(new Date(2026, 11, 1), min)).toBe(true);
    expect(pickerMonthAllowed(new Date(2026, 10, 1), min)).toBe(false);
  });
});
