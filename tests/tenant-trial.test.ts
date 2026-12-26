import { describe, expect, it } from "vitest";
import { tenantTrial } from "../src/lib/tenantTrial";

describe("saved pool trial display", () => {
  const now = Date.parse("2026-12-26T12:00:00Z");
  it("shows remaining days from the pool's saved expiry", () => {
    expect(tenantTrial("2027-01-25T12:00:00Z", now)).toEqual({ status: "active", daysLeft: 30, endsAt: "2027-01-25T12:00:00Z" });
    expect(tenantTrial("2026-12-26T12:01:00Z", now).daysLeft).toBe(1);
  });
  it("shows expired at the exact end and never a negative countdown", () => {
    expect(tenantTrial("2026-12-26T12:00:00Z", now).status).toBe("expired");
    expect(tenantTrial("2026-12-25T12:00:00Z", now).daysLeft).toBe(0);
  });
  it("does not invent a trial for legacy pools or invalid dates", () => {
    for (const date of [null, undefined, "", "invalid"]) expect(tenantTrial(date, now).status).toBe("none");
  });
});