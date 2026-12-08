export type AccountingAccess = "none" | "view" | "manage";
export type AccountingAssignment = { role: string; tenant_id: string | null; accounting_access?: string | null };

export function accountingCapabilities(assignments: AccountingAssignment[], tenantId: string | null, active: boolean) {
  if (!active) return { access: "none" as AccountingAccess, canView: false, canManage: false };
  if (assignments.some((row) => row.role === "super_admin")) {
    return { access: "manage" as AccountingAccess, canView: true, canManage: true };
  }
  const scoped = assignments.filter((row) => tenantId !== null && row.tenant_id === tenantId && ["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"].includes(row.role));
  const manage = scoped.some((row) => row.role === "tenant_admin" || row.accounting_access === "manage");
  const view = manage || scoped.some((row) => row.accounting_access === "view");
  return { access: (manage ? "manage" : view ? "view" : "none") as AccountingAccess, canView: view, canManage: manage };
}
