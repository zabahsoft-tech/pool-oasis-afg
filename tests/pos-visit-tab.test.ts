import { describe, expect, test } from "bun:test";
import { cleanCustomerSearch, isSavedTabLine, newVisitTabItems, savedTabTotal, visitTabRuleError, type VisitCartLine } from "../src/lib/pos/visitTab";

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

  test("customer search removes PostgREST expression punctuation", () => {
    expect(cleanCustomerSearch("  Ahmad, (12)% ")).toBe("Ahmad 12");
  });
});
