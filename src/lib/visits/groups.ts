export type OpenVisitLike = { id: string; key_id: string; pool_keys?: { key_code?: string } | null };

/** Group open visits by the key they share, keeping the original order of first appearance. */
export function groupOpenVisits<T extends OpenVisitLike>(visits: T[]) {
  const map = new Map<string, { keyId: string; keyCode: string; visits: T[] }>();
  for (const v of visits) {
    const g = map.get(v.key_id) ?? { keyId: v.key_id, keyCode: v.pool_keys?.key_code ?? "—", visits: [] };
    g.visits.push(v);
    map.set(v.key_id, g);
  }
  return [...map.values()];
}
