export const STAFF_ROLES = ["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"] as const;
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
