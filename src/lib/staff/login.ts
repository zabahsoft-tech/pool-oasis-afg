// Staff without a login ("employee") exist only for HR: attendance, salary and payments.
export const LOGIN_ROLES = ["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"] as const;
export const NO_LOGIN_ROLE = "employee" as const;
export const HR_STAFF_ROLES = [...LOGIN_ROLES, NO_LOGIN_ROLE] as const;

export type LoginRole = (typeof LOGIN_ROLES)[number];
export type HrStaffRole = (typeof HR_STAFF_ROLES)[number];

export const hasLogin = (role: string) => (LOGIN_ROLES as readonly string[]).includes(role);
// Only staff who can sign in use a place in the plan.
export const countsTowardStaffLimit = (role: string) => hasLogin(role);
