import { describe, expect, test } from "bun:test";
import { allocateAccountDiscount } from "../src/lib/visits/account";
import { entranceAmountToPay, entrancePaymentError } from "../src/lib/visits/entrancePayment";

describe("entrance payment", () => {
  test("accepts a whole discount up to the full entrance fee", () => {
    expect(entrancePaymentError(true, 300, 100, "card")).toBeNull();
    expect(entrancePaymentError(true, 300, 300, "cash")).toBeNull();
    expect(entranceAmountToPay(300, 100)).toBe(200);
    expect(entranceAmountToPay(300, 300)).toBe(0);
  });

  test("rejects negative, fractional, and excessive entrance discounts", () => {
    expect(entrancePaymentError(true, 300, -1, "cash")).toBe("discount");
    expect(entrancePaymentError(true, 300, 1.5, "cash")).toBe("discount");
    expect(entrancePaymentError(true, 300, 301, "cash")).toBe("discount");
  });

  test("does not apply an entrance-payment discount to pay-at-exit or membership-covered visits", () => {
    expect(entrancePaymentError(false, 300, 1, "cash")).toBe("discount");
    expect(entrancePaymentError(true, 0, 1, "cash")).toBe("discount");
    expect(entrancePaymentError(false, 300, 0, "cash")).toBeNull();
  });

  test("splits a group discount exactly without discounting any person more than their fee", () => {
    const allocated = allocateAccountDiscount([100, 100, 100], 100);
    expect(allocated).toEqual([33, 33, 34]);
    expect(allocated.reduce((sum, value) => sum + value, 0)).toBe(100);
  });
});
