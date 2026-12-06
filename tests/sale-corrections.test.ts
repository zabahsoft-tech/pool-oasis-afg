import { describe, expect, it } from "vitest";
import { canSubmitCorrection, correctionPayload, correctionTotals, type CorrectionLine } from "../src/lib/pos/saleCorrection";

const product: CorrectionLine = {
  id: "line-product", kind: "product", product_id: "product-1", package_id: null,
  qty: 2, unit_price: 250, removed: false,
};
const membership: CorrectionLine = {
  id: "line-package", kind: "membership", product_id: null, package_id: "package-1",
  qty: 1, unit_price: 1000, removed: false,
};

describe("POS sale corrections", () => {
  it("recalculates the replacement subtotal and total from the edited lines", () => {
    expect(correctionTotals([product, membership], 200)).toEqual({ subtotal: 1500, total: 1300 });
  });

  it("omits removed products and packages from the replacement", () => {
    expect(correctionPayload([{ ...product, removed: true }, membership])).toEqual([
      { kind: "membership", product_id: null, package_id: "package-1", qty: 1, unit_price: 1000 },
    ]);
  });

  it("requires a reason and at least one valid remaining line", () => {
    expect(canSubmitCorrection([product], "Wrong quantity", 0)).toBe(true);
    expect(canSubmitCorrection([product], "no", 0)).toBe(false);
    expect(canSubmitCorrection([{ ...product, removed: true }], "Wrong sale", 0)).toBe(false);
  });

  it("keeps package quantity at one and rejects invalid discounts or fractional products", () => {
    expect(canSubmitCorrection([{ ...membership, qty: 2 }], "Wrong package", 0)).toBe(false);
    expect(canSubmitCorrection([{ ...product, qty: 1.5 }], "Wrong quantity", 0)).toBe(false);
    expect(canSubmitCorrection([product], "Wrong discount", 501)).toBe(false);
  });
});
