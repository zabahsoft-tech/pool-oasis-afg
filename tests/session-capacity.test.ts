import { describe, expect, it } from "vitest";
import { activeBookings, isSlotFull } from "../src/lib/sessions/capacity";

const r = (status: string) => ({ status });

describe("session capacity", () => {
  it("is full once active bookings reach the declared capacity", () => {
    expect(isSlotFull(2, [r("reserved")])).toBe(false);
    expect(isSlotFull(2, [r("reserved"), r("checked_in")])).toBe(true);
  });

  it("frees a place when a booking is cancelled or a no-show", () => {
    const list = [r("reserved"), r("cancelled"), r("no_show")];
    expect(activeBookings(list)).toBe(1);
    expect(isSlotFull(2, list)).toBe(false);
  });
});
