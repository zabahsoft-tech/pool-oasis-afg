/** Presentation guard mirroring HR self-correction restrictions; the database remains authoritative. */
export function canEditHRRecord(actorId: string | undefined, targetId: string, isManager: boolean, isSuperAdmin: boolean) {
  return !!actorId && isManager && (actorId !== targetId || isSuperAdmin);
}
/** Salary only: an owner with no other manager in the pool may set their own salary (`soleManager` comes from the database). */
export function canEditHRSalary(actorId: string | undefined, targetId: string, isManager: boolean, isSuperAdmin: boolean, soleManager: boolean) {
  return canEditHRRecord(actorId, targetId, isManager, isSuperAdmin) || (!!actorId && isManager && actorId === targetId && soleManager);
}
