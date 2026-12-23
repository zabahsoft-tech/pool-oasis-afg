// Cash counted above what the shift's records explain is held until a different admin approves it.
export type OverageShift = {
  status: string;
  operator_id: string;
  closed_by?: string | null;
  overage_held?: number | null;
  overage_approved_at?: string | null;
};

export const overageHeld = (shift: OverageShift) => Math.max(0, shift.overage_held ?? 0);

export const overagePending = (shift: OverageShift) =>
  shift.status === "closed" && overageHeld(shift) > 0 && !shift.overage_approved_at;

/** Only a pool admin who neither ran nor closed the shift may approve its extra cash. */
export const canApproveOverage = (shift: OverageShift, userId: string | null | undefined, isTenantAdmin: boolean) =>
  overagePending(shift) && isTenantAdmin && !!userId && userId !== shift.operator_id && userId !== shift.closed_by;
