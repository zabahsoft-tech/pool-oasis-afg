import { expect, test } from "bun:test";
import { rentalAvailable, rentalDeletable, rentalInventoryValid, rentalQuantityValid } from "../src/lib/pos/rentals";
import { accountTotals } from "../src/lib/visits/account";
test("issuing one of ten life jackets leaves nine available and one in use", () => {
  expect(rentalAvailable(10, 1)).toBe(9);
});
test("rentals cannot exceed available quantity", () => {
  expect(rentalQuantityValid(2, 10, 9)).toBe(false);
  expect(rentalQuantityValid(1, 10, 9)).toBe(true);
});
test("rental quantities must be positive whole items", () => {
  expect(rentalQuantityValid(0, 10, 0)).toBe(false);
  expect(rentalQuantityValid(1.5, 10, 0)).toBe(false);
});
test("inventory cannot be reduced below items in use", () => {
  expect(rentalInventoryValid("Life jacket", 0, 1, 50)).toBe(false);
});
test("returning a jacket makes it available again", () => {
  expect(rentalAvailable(10, 0)).toBe(10);
});
test("rental charge remains due until the customer pays at checkout", () => {
  const charge = { id: "r1", name: "Life jacket", qty: 1, unit_price: 50, line_total: 50, settled_sale_id: null };
  const account = { id: "v1", customer: "Customer", member_code: "C1", key: "7", locker: null, entry_time: "2026-12-08", exit_time: null, membership: true, entry_due: 0, payment_due: false, charges: [charge], sales: [] };
  expect(accountTotals([account]).due).toBe(50);
  expect(accountTotals([{ ...account, charges: [{ ...charge, settled_sale_id: "s1" }] }]).due).toBe(0);
});
test("a rental item still out with customers cannot be deleted", () => {
  expect(rentalDeletable(1)).toBe(false);
  expect(rentalDeletable(0)).toBe(true);
});
