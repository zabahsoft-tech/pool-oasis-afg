export const LOGIN_ROLES = ["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"] as const;
// "employee" is staff without a login: HR-only, never signs in and is not counted in the plan staff cap.
export const NO_LOGIN_ROLE = "employee" as const;
export const STAFF_ROLES = [...LOGIN_ROLES, NO_LOGIN_ROLE] as const;
export const ACCOUNTING_ACCESS = ["none", "view", "manage"] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];
export type AccountingAccess = (typeof ACCOUNTING_ACCESS)[number];

type AccountChange = {
  action: "set_active" | "set_role" | "remove";
  callerId: string;
  targetUserId: string;
  targetRoles: StaffRole[];
  targetActive: boolean;
  activeAdminCount: number;
  nextActive?: boolean;
  nextRole?: StaffRole;
};

export function staffAccountChangeError(change: AccountChange): string | null {
  const isSelf = change.callerId === change.targetUserId;

  if (change.action === "set_active" && isSelf && change.nextActive === false) {
    return "cannot_deactivate_self";
  }
  if (change.action === "remove" && isSelf) return "cannot_remove_self";
  if (
    change.action === "set_role" &&
    isSelf &&
    change.nextRole !== change.targetRoles[0]
  ) {
    return "cannot_change_own_role";
  }

  const wasActiveOwner = change.targetActive && change.targetRoles.includes("tenant_admin");
  const losesOwnerRole =
    change.action === "remove" ||
    (change.action === "set_role" && change.nextRole !== "tenant_admin");
  const becomesInactive = change.action === "set_active" && change.nextActive === false;

  if (wasActiveOwner && (losesOwnerRole || becomesInactive) && change.activeAdminCount <= 1) {
    return "last_active_tenant_admin";
  }
  return null;
}

export function accountingAccessChangeError(
  targetRoles: StaffRole[],
  access: AccountingAccess,
): string | null {
  return targetRoles.includes("tenant_admin") && access !== "manage"
    ? "tenant_admin_requires_manage"
    : null;
}


type LoginAction = "set_role" | "set_accounting" | "reset_password_email" | "set_password" | "grant_login";

// Login-only actions are refused for staff without a login; a login can be granted only to them.
export function noLoginActionError(targetRoles: readonly string[], action: LoginAction): string | null {
  const noLogin = targetRoles.includes(NO_LOGIN_ROLE);
  if (action === "grant_login") return noLogin ? null : "already_has_login";
  return noLogin ? "no_login_staff" : null;
}
