import { describe, expect, test } from "bun:test";
import { entriesRemainingAfterCurrentVisit, selectedVisitMembership } from "../src/lib/visits/membershipCheckIn";

describe("membership sold during entrance", () => {
  test("including the current visit links the new membership so the existing trigger consumes one entry", () => {
    expect(selectedVisitMembership("membership-new", true)).toBe("membership-new");
  });

  test("excluding the current visit keeps the visit off the new membership", () => {
    expect(selectedVisitMembership("membership-new", false)).toBeNull();
  });

  test("a two-entry package has one entry left when the current visit is included", () => {
    expect(entriesRemainingAfterCurrentVisit(2, true)).toBe(1);
  });

  test("a two-entry package still has two entries when the current visit is excluded", () => {
    expect(entriesRemainingAfterCurrentVisit(2, false)).toBe(2);
  });

  test("unlimited and time-only packages have no numeric entry remainder", () => {
    expect(entriesRemainingAfterCurrentVisit(null, true)).toBeNull();
  });
});
