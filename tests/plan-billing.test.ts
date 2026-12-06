import { describe, expect, it } from "vitest";
import { isLimitReached, priceForPeriod, quotePlan, type Plan } from "../src/lib/billing";

const plan = (overrides: Partial<Plan>): Plan => ({
  id: "plan-id",
  code: "custom",
  name: "Custom",
  customer_cap: 200,
  staff_cap: 5,
  monthly_fee: 2500,
  annual_free_months: 2,
  features: {},
  is_default: false,
  archived_at: null,
  ...overrides,
});

const free = plan({ id: "free-id", code: "free", name: "Free", customer_cap: 100, staff_cap: 3, monthly_fee: 0 });
const pro = plan({ id: "pro-id", code: "pro", name: "Pro", customer_cap: 1000, staff_cap: 15, monthly_fee: 5000 });
const enterprise = plan({ id: "enterprise-id", code: "enterprise", name: "Enterprise", customer_cap: null, staff_cap: null, monthly_fee: 20000 });

describe("plan prices and limits", () => {
  it("keeps Free at zero and blocks the fourth staff account, including the owner", () => {
    expect(priceForPeriod(free, "monthly")).toBe(0);
    expect(isLimitReached(2, free.staff_cap)).toBe(false);
    expect(isLimitReached(3, free.staff_cap)).toBe(true);
  });

  it("blocks the sixteenth Pro staff account but not the fifteenth", () => {
    expect(isLimitReached(14, pro.staff_cap)).toBe(false);
    expect(isLimitReached(15, pro.staff_cap)).toBe(true);
    expect(isLimitReached(1000, pro.customer_cap)).toBe(true);
  });

  it("keeps Enterprise staff and customer limits unlimited", () => {
    expect(isLimitReached(100000, enterprise.staff_cap)).toBe(false);
    expect(isLimitReached(100000, enterprise.customer_cap)).toBe(false);
  });

  it("charges Pro 5000 monthly and 50000 annually with exactly 2 free months", () => {
    expect(priceForPeriod(pro, "monthly")).toBe(5000);
    expect(priceForPeriod(pro, "annual")).toBe(50000);
  });
});

describe("plan purchase quotes", () => {
  const now = new Date("2026-12-06T06:00:00.000Z");

  it("adds one month for a new monthly purchase", () => {
    expect(quotePlan(pro, "monthly", { plan_id: free.id, paid_until: null }, now)).toEqual({
      amount: 5000,
      paidUntil: "2027-01-06T06:00:00.000Z",
    });
  });

  it("adds one year for a new annual purchase", () => {
    expect(quotePlan(pro, "annual", { plan_id: free.id, paid_until: null }, now).paidUntil).toBe("2027-12-06T06:00:00.000Z");
  });

  it("extends the existing paid-through date when the same active plan is renewed", () => {
    expect(quotePlan(pro, "monthly", { plan_id: pro.id, paid_until: "2026-12-20T00:00:00.000Z" }, now).paidUntil)
      .toBe("2027-01-20T00:00:00.000Z");
  });

  it("restarts from now when an expired plan is renewed", () => {
    expect(quotePlan(pro, "annual", { plan_id: pro.id, paid_until: "2026-12-01T00:00:00.000Z" }, now).paidUntil)
      .toBe("2027-12-06T06:00:00.000Z");
  });
});
