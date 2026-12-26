import { describe, expect, it } from "vitest";
import { isOfferedPlan, isPaidCatalogPlan } from "../src/lib/planCatalog";

describe("paid plan catalog", () => {
  it("starts offered plans with paid options, not Free", () => {
    expect(["free", "pro", "enterprise", "plus"].filter(code => isPaidCatalogPlan({ code })))
      .toEqual(["pro", "enterprise", "plus"]);
  });
  it("removes archived built-in plans from purchase choices but keeps them manageable", () => {
    const removed = { code: "pro", archived_at: "2026-12-26T07:00:00Z" };
    expect(isOfferedPlan(removed)).toBe(false);
    expect(isPaidCatalogPlan(removed)).toBe(true);
    expect(isOfferedPlan({ ...removed, archived_at: null })).toBe(true);
  });
});