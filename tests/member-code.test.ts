import { describe, it, expect } from "vitest";
import { formatMemberCode } from "../src/lib/memberCode";

describe("member code format", () => {
  it("uses the pool prefix and pads to the chosen length", () => {
    expect(formatMemberCode("AQ-", 5, 42)).toBe("AQ-00042");
  });
  it("defaults to 5 digits", () => {
    expect(formatMemberCode("C-", 0, 7)).toBe("C-00007");
  });
});
