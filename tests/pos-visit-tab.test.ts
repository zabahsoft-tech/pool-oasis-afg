import { describe, expect, test } from "bun:test";
import { cleanCustomerSearch, isSavedTabLine, newSaleSubtotal, newVisitTabItems, posCartTotals, posDiscountError, previousAccountTotal, savedTabTotal, visitTabRuleError, type VisitCartLine } from "../src/lib/pos/visitTab";

const product: VisitCartLine = { key: "product:p1", kind: "product", refId: "p1", name: "Water", qty: 2, unit_price: 50 };
const membership: VisitCartLine = { key: "membership:pkg1", kind: "membership", refId: "pkg1", name: "Monthly", qty: 1, unit_price: 1000 };
const saved: VisitCartLine = { key: "tab:c1", kind: "product", refId: "p2", name: "Juice", qty: 1, unit_price: 80 };
const entry: VisitCartLine = { key: "entry:v1", kind: "entry", refId: null, name: "Entry", qty: 1, unit_price: 100 };

describe("POS open-visit exit bill", () => {
  test("only a registered pool customer with an open visit and new items can add to the bill", () => {
    expect(visitTabRuleError({ customerId: "", visitId: "v1", itemCount: 1 })).toBe("tabNeedsPoolCustomer");
    expect(visitTabRuleError({ customerId: "c1", visitId: null, itemCount: 1 })).toBe("tabNeedsOpenVisit");
    expect(visitTabRuleError({ customerId: "c1", visitId: "v1", itemCount: 0 })).toBe("tabNeedsNewItems");
    expect(visitTabRuleError({ customerId: "c1", visitId: "v1", itemCount: 1 })).toBeNull();
  });

  test("new products and packages use server lookup IDs and never resubmit saved charges or entry fees", () => {
    expect(newVisitTabItems([product, membership, saved, entry])).toEqual([
      { kind: "product", ref_id: "p1", qty: 2 },
      { kind: "package", ref_id: "pkg1", qty: 1 },
    ]);
  });

  test("saved tab lines remain identifiable and their original total is preserved", () => {
    expect(isSavedTabLine(saved)).toBe(true);
    expect(isSavedTabLine(product)).toBe(false);
    expect(savedTabTotal([product, saved, entry])).toBe(80);
  });

  test("discounts cover only new products and memberships, not saved charges or entry fees", () => {
    const lines = [product, membership, saved, entry];
    expect(newSaleSubtotal(lines)).toBe(1100);
    expect(previousAccountTotal(lines)).toBe(180);
    expect(posCartTotals(lines, 100)).toEqual({ subtotal: 1280, newItems: 1100, previousAccount: 180, total: 1180 });
    expect(posDiscountError(lines, 100)).toBeNull();
    expect(posDiscountError(lines, 1101)).toBe("discountExceedsNewItems");
  });

  test("a 100% new-item discount still collects every previous account charge", () => {
    const lines = [product, saved, entry];
    expect(posCartTotals(lines, 100).total).toBe(180);
    expect(posDiscountError([saved, entry], 1)).toBe("discountExceedsNewItems");
  });

  test("negative and fractional discounts are rejected", () => {
    expect(posDiscountError([product], -1)).toBe("invalidDiscountAmount");
    expect(posDiscountError([product], 1.5)).toBe("invalidDiscountAmount");
  });

  test("customer search removes PostgREST expression punctuation", () => {
    expect(cleanCustomerSearch("  Ahmad, (12)% ")).toBe("Ahmad 12");
  });
});
