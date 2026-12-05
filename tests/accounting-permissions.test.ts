import { describe, it, expect } from "vitest";
import { accountingCapabilities } from "../src/lib/auth/accounting";

describe("staff accounting permissions", () => {
  it("no access blocks viewing and payment management", () => {
    expect(accountingCapabilities([{ role: "receptionist", tenant_id: "pool-1", accounting_access: "none" }], "pool-1", true)).toEqual({ access: "none", canView: false, canManage: false });
  });
  it("view only permits financial reading, not payment management", () => {
    expect(accountingCapabilities([{ role: "shopkeeper", tenant_id: "pool-1", accounting_access: "view" }], "pool-1", true)).toEqual({ access: "view", canView: true, canManage: false });
  });
  it("full management permits financial reading and payment management", () => {
    expect(accountingCapabilities([{ role: "receptionist", tenant_id: "pool-1", accounting_access: "manage" }], "pool-1", true)).toEqual({ access: "manage", canView: true, canManage: true });
  });
  it("pool owners always retain full access", () => {
    expect(accountingCapabilities([{ role: "tenant_admin", tenant_id: "pool-1", accounting_access: "none" }], "pool-1", true).canManage).toBe(true);
  });
  it("another pool cannot grant access to the selected pool", () => {
    expect(accountingCapabilities([{ role: "tenant_admin", tenant_id: "pool-2", accounting_access: "manage" }], "pool-1", true).canView).toBe(false);
  });
  it("inactive staff cannot view or manage finances", () => {
    expect(accountingCapabilities([{ role: "tenant_admin", tenant_id: "pool-1", accounting_access: "manage" }], "pool-1", false)).toEqual({ access: "none", canView: false, canManage: false });
  });
});
