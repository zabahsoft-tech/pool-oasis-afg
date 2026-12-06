import type { AccountingAssignment } from "./accounting";

type QueryResult<T> = {
  data: T;
  error: unknown;
};

/**
 * A failed background refresh must not replace a valid session with empty roles
 * or an inactive account. A null result tells the provider to retain its state.
 */
export function resolveAuthContext(
  roleResult: QueryResult<AccountingAssignment[] | null>,
  profileResult: QueryResult<{ active: boolean | null } | null>,
) {
  if (roleResult.error || profileResult.error) return null;

  const roleRows = roleResult.data ?? [];
  return {
    roleRows,
    active: profileResult.data?.active === true,
    resolvedTenantId: roleRows.find((row) => row.tenant_id)?.tenant_id ?? null,
  };
}
