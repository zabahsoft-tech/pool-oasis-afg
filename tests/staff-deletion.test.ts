import { describe, test, expect } from "bun:test";
import { permanentlyDeleteStaff, staffDeletionScopeError } from "../supabase/functions/admin-users/removal";
import { staffAccountChangeError } from "../supabase/functions/admin-users/guards";

const pool = "pool-a";
const roles = [{ role: "receptionist", tenant_id: pool }];

describe("permanent staff deletion", () => {
  test("deletes the login and allows the same email to be registered again", async () => {
    const accounts = new Set(["staff@example.test"]);
    expect(await permanentlyDeleteStaff("staff-id", async (id, soft) => {
      expect(id).toBe("staff-id");
      expect(soft).toBe(false);
      accounts.delete("staff@example.test");
      return { error: null };
    })).toBeNull();
    expect(accounts.has("staff@example.test")).toBe(false);
    accounts.add("staff@example.test");
    expect(accounts.size).toBe(1);
  });

  test("failed Auth deletion is reported rather than a successful removal", async () => {
    expect(await permanentlyDeleteStaff("staff-id", async () => ({ error: { message: "database failure" } }))).toBe("staff_delete_failed");
  });

  test("an open shift blocks permanent deletion", async () => {
    expect(await permanentlyDeleteStaff("staff-id", async () => ({ error: { message: "staff_has_open_shift" } }))).toBe("staff_has_open_shift");
  });

  test("only an exclusive staff identity is eligible", () => {
    expect(staffDeletionScopeError(pool, roles, pool, false, false)).toBeNull();
    expect(staffDeletionScopeError(pool, [...roles, { role: "shopkeeper", tenant_id: "pool-b" }], pool, false, false)).toBe("protected_account");
    expect(staffDeletionScopeError(pool, [...roles, { role: "super_admin", tenant_id: null }], pool, false, false)).toBe("protected_account");
    expect(staffDeletionScopeError(pool, roles, pool, true, false)).toBe("protected_account");
    expect(staffDeletionScopeError(pool, roles, pool, false, true)).toBe("protected_account");
  });

  test("self-deletion and deleting the last active owner remain forbidden", () => {
    const change = { action: "remove" as const, callerId: "owner", targetUserId: "staff", targetRoles: ["tenant_admin" as const], targetActive: true, activeAdminCount: 1 };
    expect(staffAccountChangeError(change)).toBe("last_active_tenant_admin");
    expect(staffAccountChangeError({ ...change, targetUserId: "owner" })).toBe("cannot_remove_self");
  });
});