import { test, expect } from "bun:test";
import { buildRevenueTrend, hasChartValues, localDateKey } from "../src/lib/charts/trend";

test("the dashboard trend returns fourteen consecutive local calendar days", () => {
  const rows = buildRevenueTrend([], new Date(2026, 11, 5), 14, "en");
  expect(rows.length).toBe(14);
  expect(rows[0].key).toBe("2026-12-05");
  expect(rows[13].key).toBe("2026-12-18");
});

test("dashboard revenue is summed into the matching day", () => {
  const rows = buildRevenueTrend([
    { total: 100, created_at: new Date(2026, 11, 5, 8).toISOString() },
    { total: 250, created_at: new Date(2026, 11, 5, 16).toISOString() },
    { total: 400, created_at: new Date(2026, 11, 6, 10).toISOString() },
  ], new Date(2026, 11, 5), 14, "en");
  expect(rows[0].v).toBe(350);
  expect(rows[1].v).toBe(400);
  expect(rows[2].v).toBe(0);
});

test("sales outside the selected chart window do not change its totals", () => {
  const rows = buildRevenueTrend([{ total: 900, created_at: new Date(2026, 10, 1).toISOString() }], new Date(2026, 11, 5), 14, "en");
  expect(rows.reduce((sum, row) => sum + row.v, 0)).toBe(0);
});

test("zero-only accounting history has a no-data state", () => {
  expect(hasChartValues([{ revenue: 0, expenses: 0, net: 0 }], ["revenue", "expenses", "net"])).toBe(false);
  expect(hasChartValues([{ revenue: 100, expenses: 30, net: 70 }], ["revenue", "expenses", "net"])).toBe(true);
});

test("local date keys preserve the intended calendar day", () => {
  expect(localDateKey(new Date(2026, 0, 2, 23, 30))).toBe("2026-01-02");
});
