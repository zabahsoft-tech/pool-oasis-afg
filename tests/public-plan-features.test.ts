import { describe, expect, it } from "vitest";
import { publicPlanFeatures } from "../src/lib/publicPlanFeatures";

describe("public plan feature list", () => {
  it("shows enabled plan features, not disabled or unspecified ones", () => {
    expect(publicPlanFeatures({ pos: true, lockers: false, accounting: true, audit_export: false })).toEqual([{ key: "pos" }, { key: "accounting" }]);
  });
  it("keeps legacy text lists readable without treating arbitrary values as features", () => {
    expect(publicPlanFeatures(["Custom support", false, ""])).toEqual([{ key: "0", label: "Custom support" }]);
    expect(publicPlanFeatures(null)).toEqual([]);
    expect(publicPlanFeatures({ pos: "false", unknown: true })).toEqual([]);
  });
});