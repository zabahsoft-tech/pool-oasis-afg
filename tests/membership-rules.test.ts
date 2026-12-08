import { describe, expect, test } from "bun:test";
import { membershipPrice, membershipPurchaseError, usableMembership } from "../src/lib/customers/membershipRules";

describe("one active membership per customer", () => {
  test("an active membership blocks purchase of any further package", () => {
    expect(membershipPurchaseError(1)).toBe("membership_already_active");
    expect(membershipPurchaseError(0)).toBeNull();
  });
  test("a checkout cart cannot contain two membership packages", () => {
    expect(membershipPurchaseError(0, 1)).toBe("membership_already_active");
  });
  test("exhausted and expired memberships do not prevent the next purchase", () => {
    const now = Date.parse("2026-12-08T12:00:00Z");
    expect(usableMembership({ status: "active", expires_at: null, entries_total: 2, entries_used: 2 }, now)).toBe(false);
    expect(usableMembership({ status: "active", expires_at: "2026-12-07T12:00:00Z", entries_total: null, entries_used: 0 }, now)).toBe(false);
    expect(usableMembership({ status: "active", expires_at: "2026-12-09T12:00:00Z", entries_total: 2, entries_used: 1 }, now)).toBe(true);
    expect(usableMembership({ status: "cancelled", expires_at: null, entries_total: null, entries_used: 0 }, now)).toBe(false);
  });
  test("membership discount determines the actual amount charged", () => {
    expect(membershipPrice(1000, 25)).toBe(750);
    expect(membershipPrice(5, 90)).toBe(1);
    expect(membershipPrice(1000, 0)).toBe(1000);
    expect(membershipPrice(1000, 100)).toBe(0);
  });
  test("discounts outside zero to one hundred cannot be submitted", () => {
    for (const discount of [-1, 101, Infinity, NaN]) expect(() => membershipPrice(1000, discount)).toThrow();
  });
});