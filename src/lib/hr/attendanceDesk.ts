import type { AppRole } from '@/lib/auth/AuthContext';

const OTHER_STAFF: AppRole[] = ['super_admin', 'tenant_admin', 'receptionist', 'shopkeeper'];
/** An attendance officer with no other staff role may only use the attendance desk and their profile. */
export const isOfficerOnly = (roles: AppRole[]) => roles.includes('attendance_officer') && !roles.some((r) => OTHER_STAFF.includes(r));
export const canUseAttendanceDesk = (roles: AppRole[], canManageAccounting = false) =>
  roles.includes('attendance_officer') || roles.includes('tenant_admin') || canManageAccounting;
export const OFFICER_PATHS = ['/app/attendance-desk', '/app/profile'];
export const officerPathAllowed = (path: string) => OFFICER_PATHS.some((p) => path === p || path.startsWith(p + '/'));
