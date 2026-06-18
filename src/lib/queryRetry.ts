// Shared retry policy for React Query and direct fetch calls.
// - Retries up to 3 times on transient/network/5xx errors
// - Does NOT retry on 4xx (except 408/429)
// - Skips while offline (the OfflineBanner will refetch when back online)

const MAX_RETRIES = 3;

function getStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const e = error as Record<string, unknown>;
  if (typeof e.status === "number") return e.status as number;
  const ctx = e.context as { status?: number } | undefined;
  if (ctx && typeof ctx.status === "number") return ctx.status;
  const resp = e.response as { status?: number } | undefined;
  if (resp && typeof resp.status === "number") return resp.status;
  return undefined;
}

export function isRetryableError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  const status = getStatus(error);
  if (status === undefined) {
    // Likely a network / fetch failure
    const msg = (error as { message?: string } | null)?.message?.toLowerCase() ?? "";
    return (
      msg.includes("network") ||
      msg.includes("failed to fetch") ||
      msg.includes("load failed") ||
      msg.includes("timeout") ||
      msg.includes("fetch")
    );
  }
  if (status >= 500) return true;
  if (status === 408 || status === 429) return true;
  return false;
}

export function queryRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false;
  return isRetryableError(error);
}

export function queryRetryDelay(attemptIndex: number): number {
  // 500ms, 1500ms, 4000ms (capped)
  return Math.min(4000, 500 * Math.pow(3, attemptIndex));
}
