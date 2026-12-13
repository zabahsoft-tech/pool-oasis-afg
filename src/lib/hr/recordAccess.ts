/** Presentation guard mirroring HR self-correction restrictions; the database remains authoritative. */
export function canEditHRRecord(actorId: string | undefined, targetId: string, isManager: boolean, isSuperAdmin: boolean) {
  return !!actorId && isManager && (actorId !== targetId || isSuperAdmin);
}