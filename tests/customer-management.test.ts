import { describe, expect, it } from "vitest";
import { customerMatchesView } from "../src/lib/customers/customerView";
import { customerDeletionBlockers, standaloneMembershipBlockReason } from "../src/lib/customers/customerDeletion";

describe("customer management", () => {
  it("allows cancellation of unused standalone packages", () => {
    expect(standaloneMembershipBlockReason({ status: "active", entries_used: 0 }, false)).toBeNull();
  });
  it("requires linked payments to be resolved rather than deleting their package", () => {
    expect(standaloneMembershipBlockReason({ status: "active", entries_used: 0 }, true)).toBe("membership_has_payment");
  });
  it("keeps used standalone packages protected", () => {
    expect(standaloneMembershipBlockReason({ status: "active", entries_used: 1 }, false)).toBe("membership_already_used");
  });
  it("separates active and archived customers without losing the all view", () => {
    const active = { archived_at: null };
    const archived = { archived_at: "2026-12-06T06:00:00Z" };
    expect(customerMatchesView(active, "active")).toBe(true);
    expect(customerMatchesView(active, "archived")).toBe(false);
    expect(customerMatchesView(archived, "archived")).toBe(true);
    expect(customerMatchesView(archived, "all")).toBe(true);
  });

  it("requires completed payments to be voided before permanent deletion", () => {
    expect(customerDeletionBlockers({ completedSales: 1, usableMemberships: 0, openVisits: 0, activeLockers: 0 }))
      .toEqual(["customer_has_completed_payments"]);
  });

  it("requires usable packages, open visits, and active lockers to be resolved", () => {
    expect(customerDeletionBlockers({ completedSales: 0, usableMemberships: 2, openVisits: 1, activeLockers: 1 }))
      .toEqual(["customer_has_active_packages", "customer_has_open_visit", "customer_has_active_locker"]);
  });

  it("allows deletion only when all blocking related records are resolved", () => {
    expect(customerDeletionBlockers({ completedSales: 0, usableMemberships: 0, openVisits: 0, activeLockers: 0 }))
      .toEqual([]);
  });
});
