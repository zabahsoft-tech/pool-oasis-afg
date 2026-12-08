import { z } from "zod";

export function membershipPurchaseError(activeCount: number, membershipLines = 0): string | null {
  return activeCount > 0 || membershipLines > 0 ? "membership_already_active" : null;
}

export function membershipPrice(price: number, discountPercent: number): number {
  const input = z.object({ price: z.number().int().nonnegative(), discount: z.number().finite().min(0).max(100) }).parse({ price, discount: discountPercent });
  return Math.round(input.price * (100 - input.discount) / 100);
}

export function usableMembership(m: { status?: string; expires_at: string | null; entries_total: number | null; entries_used: number }, now = Date.now()): boolean {
  return (!m.status || m.status === "active") && (!m.expires_at || new Date(m.expires_at).getTime() > now) && (m.entries_total == null || m.entries_used < m.entries_total);
}