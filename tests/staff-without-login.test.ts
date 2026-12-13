import { describe, expect, test } from "bun:test";
import { HR_STAFF_ROLES, countsTowardStaffLimit, hasLogin } from "../src/lib/staff/login";
import { noLoginActionError, STAFF_ROLES } from "../supabase/functions/admin-users/guards";
import { staffDeletionScopeError } from "../supabase/functions/admin-users/removal";

describe("staff without a login", () => {
  test("they are staff for attendance and payroll but cannot sign in", () => {
    expect(HR_STAFF_ROLES).toContain("employee");
    expect(STAFF_ROLES).toContain("employee");
    expect(hasLogin("employee")).toBe(false);
    expect(hasLogin("receptionist")).toBe(true);
  });

  test("they do not use a place in the plan's staff limit", () => {
    expect(countsTowardStaffLimit("employee")).toBe(false);
    for (const role of ["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"]) {
      expect(countsTowardStaffLimit(role)).toBe(true);
    }
  });

  test("login-only actions are refused and a login is given only once", () => {
    expect(noLoginActionError(["employee"], "set_password")).toBe("no_login_staff");
    expect(noLoginActionError(["employee"], "set_accounting")).toBe("no_login_staff");
    expect(noLoginActionError(["employee"], "grant_login")).toBeNull();
    expect(noLoginActionError(["receptionist"], "grant_login")).toBe("already_has_login");
  });

  test("they can be deleted like other staff of the same pool", () => {
    expect(staffDeletionScopeError("pool-a", [{ role: "employee", tenant_id: "pool-a" }], "pool-a", false, false)).toBeNull();
  });
});
