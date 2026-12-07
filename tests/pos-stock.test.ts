import { describe, expect, test } from "bun:test";
import { cartStockIssues, productQuantityInCart, remainingProductStock, stockIssueForProduct } from "../src/lib/pos/stock";
import type { VisitCartLine } from "../src/lib/pos/visitTab";

const goggles = { id: "p1", name: "Goggles", stock_qty: 5 };
const unlimited = { id: "p2", name: "Service", stock_qty: null };
const line = (qty: number, key = "product:p1"): VisitCartLine => ({
  key,
  kind: "product",
  refId: "p1",
  name: "Goggles",
  qty,
  unit_price: 100,
});

describe("POS live stock limits", () => {
  test("a product cannot be added when its stock is zero", () => {
    const out = { ...goggles, stock_qty: 0 };
    expect(stockIssueForProduct(out, [], 1)).toEqual({
      productId: "p1",
      name: "Goggles",
      requested: 1,
      available: 0,
    });
  });

  test("adding or increasing a cart line cannot exceed available stock", () => {
    expect(stockIssueForProduct(goggles, [line(4)], 1)).toBeNull();
    expect(stockIssueForProduct(goggles, [line(5)], 1)?.available).toBe(5);
    expect(stockIssueForProduct(goggles, [line(5)], 1)?.requested).toBe(6);
  });

  test("new and saved exit-bill lines count toward the same product limit", () => {
    const saved = { ...line(2, "tab:c1") };
    expect(productQuantityInCart([line(2), saved], "p1")).toBe(4);
    expect(stockIssueForProduct(goggles, [line(2), saved], 2)?.requested).toBe(6);
  });

  test("stock-independent products remain sellable", () => {
    const serviceLine = { ...line(99), refId: "p2", key: "product:p2" };
    expect(stockIssueForProduct(unlimited, [serviceLine], 1)).toBeNull();
    expect(remainingProductStock(unlimited, [serviceLine])).toBeNull();
  });

  test("realtime stock reductions produce a blocking cart issue and remaining quantity", () => {
    const reduced = { ...goggles, stock_qty: 1 };
    expect(cartStockIssues([line(2)], [reduced])).toEqual([{
      productId: "p1",
      name: "Goggles",
      requested: 2,
      available: 1,
    }]);
    expect(remainingProductStock(goggles, [line(2)])).toBe(3);
    expect(remainingProductStock(goggles, [line(8)])).toBe(0);
  });
});
