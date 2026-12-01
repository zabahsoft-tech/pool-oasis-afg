/** Unverified users may use the app for this many days after sign-up. */
export const EMAIL_GRACE_DAYS = 3;

export interface GraceState {
  verified: boolean;
  /** Whole days left (rounded up); 0 when expired. */
  daysLeft: number;
  expired: boolean;
  deadline: Date | null;
}

export function emailGrace(
  user: { email_confirmed_at?: string | null; created_at?: string | null } | null | undefined,
  now: Date = new Date(),
): GraceState {
  if (!user || user.email_confirmed_at || !user.created_at) {
    return { verified: true, daysLeft: EMAIL_GRACE_DAYS, expired: false, deadline: null };
  }
  const deadline = new Date(new Date(user.created_at).getTime() + EMAIL_GRACE_DAYS * 86400000);
  const ms = deadline.getTime() - now.getTime();
  return {
    verified: false,
    daysLeft: ms > 0 ? Math.ceil(ms / 86400000) : 0,
    expired: ms <= 0,
    deadline,
  };
}
