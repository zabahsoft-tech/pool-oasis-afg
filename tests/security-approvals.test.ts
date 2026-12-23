import { describe, expect, test } from "bun:test";
import { canApproveOverage, overagePending } from "../src/lib/pos/shiftOverage";
import { landingMediaPaths, unusedLandingMedia } from "../src/lib/landing/api";

const shift = { status: "closed", operator_id: "cashier", closed_by: "owner", overage_held: 500, overage_approved_at: null };

describe("extra shift cash needs a different admin", () => {
  test("extra cash stays pending until approved", () => {
    expect(overagePending(shift)).toBe(true);
    expect(overagePending({ ...shift, overage_approved_at: "2026-12-23T00:00:00Z" })).toBe(false);
    expect(overagePending({ ...shift, overage_held: 0 })).toBe(false);
  });
  test("the person who ran or closed the shift cannot approve it", () => {
    expect(canApproveOverage(shift, "cashier", true)).toBe(false);
    expect(canApproveOverage(shift, "owner", true)).toBe(false);
  });
  test("another admin can approve; other staff cannot", () => {
    expect(canApproveOverage(shift, "second-admin", true)).toBe(true);
    expect(canApproveOverage(shift, "receptionist", false)).toBe(false);
  });
});

describe("withdrawn landing photos are deleted", () => {
  const url = (path: string) => `https://x.supabase.co/storage/v1/object/sign/landing-media/${path}?token=abc`;
  const content = { hero: { image: url("hero/keep.jpg") }, logos: { items: [{ image: url("logos/keep.png") }] } };
  test("photos still on the page are kept", () => {
    expect([...landingMediaPaths(content)].sort()).toEqual(["hero/keep.jpg", "logos/keep.png"]);
  });
  test("removed photos are deleted, brand logos are never touched", () => {
    expect(unusedLandingMedia(["hero/keep.jpg", "hero/old.jpg", "logos/keep.png", "testimonials/gone.png", "branding/logo.png"], content))
      .toEqual(["hero/old.jpg", "testimonials/gone.png"]);
  });
});
