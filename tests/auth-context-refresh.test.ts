import { describe, expect, it } from "vitest";
import { resolveAuthContext } from "../src/lib/auth/contextRefresh";

const staffRoles = [
  { role: "receptionist", tenant_id: "pool-1", accounting_access: "manage" },
];

describe("authentication context refreshes", () => {
  it("retains the current account state when the profile request fails", () => {
    expect(resolveAuthContext(
      { data: staffRoles, error: null },
      { data: null, error: new Error("connection lost") },
    )).toBeNull();
  });

  it("retains the current roles and accounting access when their request fails", () => {
    expect(resolveAuthContext(
      { data: null, error: new Error("connection lost") },
      { data: { active: true }, error: null },
    )).toBeNull();
  });

  it("still applies a successful inactive-account response", () => {
    expect(resolveAuthContext(
      { data: staffRoles, error: null },
      { data: { active: false }, error: null },
    )).toEqual({
      roleRows: staffRoles,
      active: false,
      resolvedTenantId: "pool-1",
    });
  });
});
