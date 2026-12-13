import { assertEquals } from "jsr:@std/assert";
import {
  accountingAccessChangeError,
  noLoginActionError,
  staffAccountChangeError,
} from "./guards.ts";

const base = {
  callerId: "owner-1",
  targetUserId: "staff-1",
  targetRoles: ["receptionist" as const],
  targetActive: true,
  activeAdminCount: 1,
};

Deno.test("an owner cannot deactivate their own account", () => {
  assertEquals(
    staffAccountChangeError({ ...base, action: "set_active", targetUserId: "owner-1", nextActive: false }),
    "cannot_deactivate_self",
  );
});

Deno.test("an owner cannot remove their own account", () => {
  assertEquals(
    staffAccountChangeError({ ...base, action: "remove", targetUserId: "owner-1" }),
    "cannot_remove_self",
  );
});

Deno.test("the last active owner cannot be deactivated", () => {
  assertEquals(
    staffAccountChangeError({
      ...base,
      action: "set_active",
      targetUserId: "owner-2",
      targetRoles: ["tenant_admin"],
      nextActive: false,
    }),
    "last_active_tenant_admin",
  );
});

Deno.test("the last active owner cannot be demoted or removed", () => {
  for (const action of ["set_role", "remove"] as const) {
    assertEquals(
      staffAccountChangeError({
        ...base,
        action,
        targetUserId: "owner-2",
        targetRoles: ["tenant_admin"],
        nextRole: action === "set_role" ? "receptionist" : undefined,
      }),
      "last_active_tenant_admin",
    );
  }
});

Deno.test("another active owner allows an owner to be deactivated", () => {
  assertEquals(
    staffAccountChangeError({
      ...base,
      action: "set_active",
      targetUserId: "owner-2",
      targetRoles: ["tenant_admin"],
      activeAdminCount: 2,
      nextActive: false,
    }),
    null,
  );
});

Deno.test("ordinary staff can be deactivated and reactivated", () => {
  assertEquals(staffAccountChangeError({ ...base, action: "set_active", nextActive: false }), null);
  assertEquals(staffAccountChangeError({ ...base, action: "set_active", nextActive: true }), null);
});

Deno.test("pool owners always retain full accounting access", () => {
  assertEquals(accountingAccessChangeError(["tenant_admin"], "view"), "tenant_admin_requires_manage");
  assertEquals(accountingAccessChangeError(["tenant_admin"], "manage"), null);
  assertEquals(accountingAccessChangeError(["receptionist"], "view"), null);
});


Deno.test("staff without a login cannot get a role, money access or a password", () => {
  for (const action of ["set_role", "set_accounting", "reset_password_email", "set_password"] as const) {
    assertEquals(noLoginActionError(["employee"], action), "no_login_staff");
    assertEquals(noLoginActionError(["receptionist"], action), null);
  }
});

Deno.test("a login can be given only to staff without one", () => {
  assertEquals(noLoginActionError(["employee"], "grant_login"), null);
  assertEquals(noLoginActionError(["shopkeeper"], "grant_login"), "already_has_login");
});
