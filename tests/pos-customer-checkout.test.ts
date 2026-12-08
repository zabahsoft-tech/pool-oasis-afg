import { describe, expect, test } from "bun:test";
import { posCustomerRuleError } from "../src/lib/pos/customerCheckout";

describe("POS pool and walk-in customer rules", () => {
  test("walk-in customers can buy products with cash", () => {
    expect(posCustomerRuleError({ customerId: "", paymentMethod: "cash", hasMembershipLine: false })).toBeNull();
  });

  test("walk-in customers cannot pay by card", () => {
    expect(posCustomerRuleError({ customerId: "", paymentMethod: "card", hasMembershipLine: false })).toBe("walkInCashOnly");
  });

  test("walk-in customers cannot use another non-cash payment method", () => {
    expect(posCustomerRuleError({ customerId: "", paymentMethod: "other", hasMembershipLine: false })).toBe("walkInCashOnly");
  });

  test("pool customers can pay by card or other methods", () => {
    for (const paymentMethod of ["cash", "card", "other"] as const) {
      expect(posCustomerRuleError({ customerId: "pool-customer", paymentMethod, hasMembershipLine: false })).toBeNull();
    }
  });

  test("walk-in customers cannot buy a membership package", () => {
    expect(posCustomerRuleError({ customerId: "", paymentMethod: "cash", hasMembershipLine: true })).toBe("membershipNeedsCustomer");
  });

  test("pool customers can buy a membership package", () => {
    expect(posCustomerRuleError({ customerId: "pool-customer", paymentMethod: "cash", hasMembershipLine: true })).toBeNull();
  });

  test("the in-pool tab requires a selected customer with an open visit", () => {
    expect(posCustomerRuleError({ customerId: "", paymentMethod: "cash", hasMembershipLine: false, salesMode: "pool", hasOpenVisit: false })).toBe("poolCustomerRequired");
    expect(posCustomerRuleError({ customerId: "outside-customer", paymentMethod: "cash", hasMembershipLine: false, salesMode: "pool", hasOpenVisit: false })).toBe("customerNotInPool");
    expect(posCustomerRuleError({ customerId: "inside-customer", paymentMethod: "cash", hasMembershipLine: false, salesMode: "pool", hasOpenVisit: true })).toBeNull();
  });

  test("the general tab rejects customers who are currently inside the pool", () => {
    expect(posCustomerRuleError({ customerId: "inside-customer", paymentMethod: "cash", hasMembershipLine: false, salesMode: "general", hasOpenVisit: true })).toBe("customerInPool");
    expect(posCustomerRuleError({ customerId: "outside-customer", paymentMethod: "card", hasMembershipLine: false, salesMode: "general", hasOpenVisit: false })).toBeNull();
  });
});
