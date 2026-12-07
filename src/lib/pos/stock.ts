import type { VisitCartLine } from "./visitTab";

export type StockProduct = {
  id: string;
  name: string;
  stock_qty: number | null;
};

export type StockIssue = {
  productId: string;
  name: string;
  requested: number;
  available: number;
};

export function productQuantityInCart(lines: VisitCartLine[], productId: string) {
  return lines
    .filter((line) => line.kind === "product" && line.refId === productId)
    .reduce((sum, line) => sum + line.qty, 0);
}

/** Null stock means the product is not stock-tracked and remains unlimited. */
export function stockIssueForProduct(
  product: StockProduct,
  lines: VisitCartLine[],
  additionalQuantity = 0,
): StockIssue | null {
  if (product.stock_qty == null) return null;
  const requested = productQuantityInCart(lines, product.id) + additionalQuantity;
  if (requested <= product.stock_qty) return null;
  return {
    productId: product.id,
    name: product.name,
    requested,
    available: Math.max(0, product.stock_qty),
  };
}

export function cartStockIssues(lines: VisitCartLine[], products: StockProduct[]): StockIssue[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  const productIds = Array.from(new Set(
    lines.filter((line) => line.kind === "product" && line.refId).map((line) => line.refId as string),
  ));
  return productIds.flatMap((productId) => {
    const product = byId.get(productId);
    if (!product) return [];
    const issue = stockIssueForProduct(product, lines);
    return issue ? [issue] : [];
  });
}

export function remainingProductStock(product: StockProduct, lines: VisitCartLine[]) {
  if (product.stock_qty == null) return null;
  return Math.max(0, product.stock_qty - productQuantityInCart(lines, product.id));
}
