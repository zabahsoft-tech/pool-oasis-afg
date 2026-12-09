import { describe, expect, it } from 'bun:test';
import { isCalendarMonth } from '../src/lib/partners/monthLabel';

describe('monthly partner periods', () => {
  it('recognizes a complete calendar month including leap February', () => {
    expect(isCalendarMonth('2026-11-01', '2026-11-30')).toBe(true);
    expect(isCalendarMonth('2024-02-01', '2024-02-29')).toBe(true);
    expect(isCalendarMonth('2024-02-01', '2024-02-28')).toBe(false);
  });
  it('keeps the existing November 1–December 6 declaration as one historical period', () => {
    expect(isCalendarMonth('2026-11-01', '2026-12-06')).toBe(false);
    expect(isCalendarMonth('2026-12-07', '2026-12-31')).toBe(false);
  });
});