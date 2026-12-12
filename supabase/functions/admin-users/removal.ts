import { STAFF_ROLES } from "./guards.ts";

type RoleScope = { role: string; tenant_id: string | null };

export function staffDeletionScopeError(
  tenantId: string,
  roles: RoleScope[],
  profileTenantId: string | null,
  hasCustomerIdentity: boolean,
  ownsOtherPool: boolean,
): string | null {
  if (hasCustomerIdentity || ownsOtherPool ||
    (profileTenantId !== null && profileTenantId !== tenantId) ||
    roles.some((r) => r.tenant_id !== tenantId || !STAFF_ROLES.some((role) => role === r.role))) {
    return "protected_account";
  }
  return null;
}

// Never remove roles first: a failed Auth deletion must leave the staff row retryable.
export async function permanentlyDeleteStaff(
  userId: string,
  deleteAccount: (userId: string, shouldSoftDelete: boolean) => Promise<{ error: { message: string } | null }>,
): Promise<string | null> {
  const { error } = await deleteAccount(userId, false);
  if (!error) return null;
  for (const code of ["staff_has_open_shift", "last_active_tenant_admin", "plan_expired_read_only"]) {
    if (error.message.includes(code)) return code;
  }
  return "staff_delete_failed";
}