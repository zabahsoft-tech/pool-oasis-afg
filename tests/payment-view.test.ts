import { describe, it, expect } from "bun:test";
import { emptyPaymentFilters, paymentMatches, paymentTotals, readAllPaymentRows, canChangeUnpaidCharge, type PaymentRecord } from "../src/lib/payments/paymentView";
const record: PaymentRecord = { id: "sale-1", source: "sale", sourceId: "1", customerId: "customer-1", customerName: "Ahmad", memberCode: "AMU-001", createdAt: new Date(2026, 11, 6, 14, 30).toISOString(), amount: 1000, status: "paid", method: "cash", categories: ["membership"], description: "Monthly swim" };
describe("all-time customer payments", () => {
  it("defaults to all dates and customers", () => expect(paymentMatches(record, emptyPaymentFilters)).toBe(true));
  it("filters a specific customer", () => {
    expect(paymentMatches(record, { ...emptyPaymentFilters, customerId: "customer-1" })).toBe(true);
    expect(paymentMatches(record, { ...emptyPaymentFilters, customerId: "customer-2" })).toBe(false);
  });
  it("uses inclusive local date boundaries", () => {
    expect(paymentMatches(record, { ...emptyPaymentFilters, from: "2026-12-06", to: "2026-12-06" })).toBe(true);
    expect(paymentMatches(record, { ...emptyPaymentFilters, from: "2026-12-07" })).toBe(false);
  });
  it("filters local time and supports overnight ranges", () => {
    expect(paymentMatches(record, { ...emptyPaymentFilters, startTime: "14:00", endTime: "15:00" })).toBe(true);
    expect(paymentMatches(record, { ...emptyPaymentFilters, startTime: "15:00" })).toBe(false);
    const late = { ...record, createdAt: new Date(2026, 11, 6, 23, 30).toISOString() };
    expect(paymentMatches(late, { ...emptyPaymentFilters, startTime: "22:00", endTime: "02:00" })).toBe(true);
    expect(paymentMatches(record, { ...emptyPaymentFilters, startTime: "22:00", endTime: "02:00" })).toBe(false);
  });
  it("separates unpaid, paid and voided records", () => {
    expect(paymentMatches(record, { ...emptyPaymentFilters, status: "unpaid" })).toBe(false);
    expect(paymentMatches({ ...record, status: "unpaid" }, { ...emptyPaymentFilters, status: "unpaid" })).toBe(true);
  });
  it("filters payment methods, categories and customer codes", () => {
    expect(paymentMatches(record, { ...emptyPaymentFilters, method: "card" })).toBe(false);
    expect(paymentMatches(record, { ...emptyPaymentFilters, category: "locker" })).toBe(false);
    expect(paymentMatches(record, { ...emptyPaymentFilters, search: "amu-001" })).toBe(true);
  });
  it("excludes voided sales from income and separates unpriced entry fees", () => {
    expect(paymentTotals([record, { ...record, status: "voided", amount: 300 }, { ...record, status: "unpaid", amount: 200 }, { ...record, status: "unpaid", amount: null }])).toEqual({ paid: 1000, voided: 300, unpaid: 200, unpriced: 1 });
  });
  it("loads more than 1000 records instead of silently truncating history", async () => {
    const source = Array.from({ length: 1101 }, (_, id) => ({ id }));
    expect((await readAllPaymentRows((start, end) => Promise.resolve({ data: source.slice(start, end + 1), error: null }))).length).toBe(1101);
  });
  it("does not allow editing or deleting settled charges", () => {
    expect(canChangeUnpaidCharge({ settled_sale_id: null })).toBe(true);
    expect(canChangeUnpaidCharge({ settled_sale_id: "sale-1" })).toBe(false);
  });
});