export type VisitCartLine = {
  key: string;
  kind: "product" | "membership" | "entry";
  refId: string | null;
  name: string;
  qty: number;
  unit_price: number;
};

export type NewVisitTabItem = {
  kind: "product" | "package";
  ref_id: string;
  qty: number;
};

export function cleanCustomerSearch(value: string) {
  return value.trim().replace(/[,()%]/g, " ").replace(/\s+/g, " ").trim();
}

export function isSavedTabLine(line: Pick<VisitCartLine, "key">) {
  return line.key.startsWith("tab:");
}

/** Only newly added products/packages can be sent to an open visit's exit bill. */
export function newVisitTabItems(lines: VisitCartLine[]): NewVisitTabItem[] {
  return lines
    .filter((line) => !isSavedTabLine(line) && (line.kind === "product" || line.kind === "membership") && !!line.refId)
    .map((line) => ({
      kind: line.kind === "membership" ? "package" : "product",
      ref_id: line.refId as string,
      qty: line.qty,
    }));
}

export function visitTabRuleError({ customerId, visitId, itemCount }: { customerId: string; visitId: string | null; itemCount: number }) {
  if (!customerId) return "tabNeedsPoolCustomer";
  if (!visitId) return "tabNeedsOpenVisit";
  if (itemCount < 1) return "tabNeedsNewItems";
  return null;
}

export function savedTabTotal(lines: VisitCartLine[]) {
  return lines.filter(isSavedTabLine).reduce((sum, line) => sum + line.qty * line.unit_price, 0);
}
