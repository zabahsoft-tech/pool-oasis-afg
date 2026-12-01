/** Mirrors the server trigger `assign_member_code`: prefix + zero-padded sequence. */
export function formatMemberCode(prefix: string, digits: number, seq: number): string {
  const d = Math.max(1, Math.min(10, Math.floor(digits || 5)));
  return `${prefix ?? ""}${String(seq).padStart(d, "0")}`;
}
