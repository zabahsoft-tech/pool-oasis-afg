import { test, expect } from "bun:test";
import { dateAfterDays, isRentalExpiring, isValidLockerPrice, rentalDurationDays, rentalPhase, validateRentalValues } from "../src/lib/lockers/rentals";

test("a seven-day locker rental includes both its start and end dates", () => {
  expect(dateAfterDays("2026-12-05", 7)).toBe("2026-12-11");
  expect(rentalDurationDays("2026-12-05", "2026-12-11")).toBe(7);
});

test("a rental cannot end before it starts", () => {
  expect(validateRentalValues({ startsOn: "2026-12-10", endsOn: "2026-12-09", price: 100 }, { today: "2026-12-05" })).toBe("invalid_rental_dates");
});

test("a new rental cannot start in the past", () => {
  expect(validateRentalValues({ startsOn: "2026-12-04", endsOn: "2026-12-10", price: 100 }, { today: "2026-12-05" })).toBe("invalid_rental_dates");
});

test("a rental price must be a non-negative whole amount", () => {
  expect(validateRentalValues({ startsOn: "2026-12-05", endsOn: "2026-12-10", price: -1 }, { today: "2026-12-05" })).toBe("invalid_rental_price");
  expect(validateRentalValues({ startsOn: "2026-12-05", endsOn: "2026-12-10", price: 10.5 }, { today: "2026-12-05" })).toBe("invalid_rental_price");
});

test("the standard price is one non-negative whole amount per rental", () => {
  expect(isValidLockerPrice(250)).toBe(true);
  expect(isValidLockerPrice(0)).toBe(true);
  expect(isValidLockerPrice(-1)).toBe(false);
  expect(isValidLockerPrice(10.5)).toBe(false);
});

test("a current rental is flagged during its final seven days", () => {
  const rental = { status: "active" as const, starts_on: "2026-12-01", ends_on: "2026-12-10" };
  expect(isRentalExpiring(rental, "2026-12-05", 7)).toBe(true);
  expect(isRentalExpiring(rental, "2026-12-01", 7)).toBe(false);
});

test("scheduled and expired rentals are distinct from current rentals", () => {
  expect(rentalPhase({ status: "active", starts_on: "2026-12-08", ends_on: "2026-12-20" }, "2026-12-05")).toBe("scheduled");
  expect(rentalPhase({ status: "active", starts_on: "2026-12-01", ends_on: "2026-12-04" }, "2026-12-05")).toBe("expired");
  expect(rentalPhase({ status: "ended", starts_on: "2026-12-01", ends_on: "2026-12-04" }, "2026-12-05")).toBe("closed");
});

import { lockerRentalTotal } from "../src/lib/lockers/rentals";
const rates = { day: 20, week: 100, month: 300 };
test("short locker rentals use the daily price", () => expect(lockerRentalTotal(3, rates)).toBe(60));
test("a 7-day locker rental uses the weekly price", () => expect(lockerRentalTotal(7, rates)).toBe(100));
test("39 days = 1 month + 1 week + 2 days", () => expect(lockerRentalTotal(39, rates)).toBe(440));
