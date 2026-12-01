import { test, expect } from "bun:test";
import { emailGrace } from "../src/lib/auth/emailGrace";

const created = "2026-12-01T00:00:00Z";
const at = (days: number) => new Date(new Date(created).getTime() + days * 86400000);

test("new unverified user has 3 days", () => {
  const g = emailGrace({ created_at: created, email_confirmed_at: null }, at(0));
  expect(g.expired).toBe(false);
  expect(g.daysLeft).toBe(3);
});
test("still allowed at 2.9 days", () => {
  const g = emailGrace({ created_at: created }, at(2.9));
  expect(g.expired).toBe(false);
  expect(g.daysLeft).toBe(1);
});
test("blocked after 3.1 days", () => {
  expect(emailGrace({ created_at: created }, at(3.1)).expired).toBe(true);
});
test("verified user is never blocked", () => {
  const g = emailGrace({ created_at: created, email_confirmed_at: created }, at(30));
  expect(g.verified).toBe(true);
  expect(g.expired).toBe(false);
});
