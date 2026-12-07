import { describe, expect, it } from "vitest";
import { resolvePeriod } from "../src/lib/charts/periods";

describe("report periods", () => {
  const now = new Date(2026, 11, 7, 15, 0);
  it("last 7 days includes today and compares with the 7 days before", () => {
    const p = resolvePeriod("d7", undefined, undefined, now);
    expect(p.days).toBe(7);
    expect(p.start).toEqual(new Date(2026, 11, 1));
    expect(p.prevStart).toEqual(new Date(2026, 10, 24));
  });
  it("custom range is inclusive of the end date", () => {
    const p = resolvePeriod("custom", "2026-11-01", "2026-11-30", now);
    expect(p.days).toBe(30);
  });
});
