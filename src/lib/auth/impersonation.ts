// Helpers for super-admin "view as tenant" impersonation.
// State persists in sessionStorage so a reload keeps the view active.
const KEY = "impersonate-tenant";

export type ImpersonationState = { id: string; name: string } | null;

export function readImpersonation(): ImpersonationState {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === "string") return parsed;
  } catch {}
  return null;
}

export function writeImpersonation(state: ImpersonationState) {
  if (!state) sessionStorage.removeItem(KEY);
  else sessionStorage.setItem(KEY, JSON.stringify(state));
}
