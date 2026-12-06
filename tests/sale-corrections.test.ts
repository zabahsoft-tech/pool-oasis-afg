import { describe, expect, it } from "vitest";
import { canSubmitCorrection, correctionBlockReason, correctionPayload, correctionTotals, type CorrectionLine } from "../src/lib/pos/saleCorrection";

const product: CorrectionLine = {
  id: "line-product", kind: "product", product_id: "product-1", package_id: null,
  qty: 2, unit_price: 250, removed: false,
};
const membership: CorrectionLine = {
  id: "line-package", kind: "membership", product_id: null, package_id: "package-1",
  qty: 1, unit_price: 1000, removed: false,
};

describe("POS sale corrections", () => {
  it("keeps payments with missing item history protected", () => {
    expect(correctionBlockReason({ status: "completed", sale_items: [] })).toBe("unsupported_sale_correction");
  });
  it("keeps entry payments protected rather than erasing financial history", () => {
    expect(correctionBlockReason({ status: "completed", sale_items: [{ kind: "entry" }] })).toBe("unsupported_sale_correction");
  });
  it("keeps locker payments protected rather than erasing rental settlement", () => {
    expect(correctionBlockReason({ status: "completed", sale_items: [{ kind: "locker" }] })).toBe("unsupported_sale_correction");
  });
  it("protects sales linked to settled visit charges or locker rentals", () => {
    const sale = { status: "completed", sale_items: [{ kind: "product" }] };
    expect(correctionBlockReason({ ...sale, visit_charges: [{ id: "charge-1" }] })).toBe("sale_has_settled_dependencies");
    expect(correctionBlockReason({ ...sale, locker_rentals: [{ id: "rental-1" }] })).toBe("sale_has_settled_dependencies");
  });
  it("allows legacy product payments without a shift but not closed-shift payments", () => {
    expect(correctionBlockReason({ status: "completed", cashbox_sessions: null, sale_items: [{ kind: "product" }] })).toBeNull();
  });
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

  it("blocks corrections for used packages and closed shifts", () => {
    const completed = { status: "completed", cashbox_sessions: { status: "open" }, sale_items: [{ kind: "membership", memberships: { entries_used: 0 } }] };
    expect(correctionBlockReason(completed)).toBeNull();
    expect(correctionBlockReason({ ...completed, sale_items: [{ kind: "membership", memberships: { entries_used: 1 } }] })).toBe("membership_already_used");
    expect(correctionBlockReason({ ...completed, cashbox_sessions: { status: "closed" } })).toBe("closed_shift_correction");
  });

  it("keeps voided payments visible but does not offer another correction", () => {
    expect(correctionBlockReason({ status: "voided", sale_items: [{ kind: "product", memberships: null }] })).toBe("sale_already_voided");
  });
});
