import { get, set, del } from "idb-keyval";
type AsyncStorage<T = string> = {
  getItem: (key: string) => Promise<T | null>;
  setItem: (key: string, value: T) => Promise<unknown>;
  removeItem: (key: string) => Promise<unknown>;
};
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type { Query } from "@tanstack/react-query";

// Query keys whose data should NEVER be persisted to disk.
// Auth, sessions, impersonation, chat, wallet, shift, receipts are sensitive
// or change too fast to be useful as a "cached first paint".
const DENY_KEY_FRAGMENTS = [
  "auth",
  "session",
  "impersonation",
  "support-messages",
  "support-threads",
  "support-unread",
  "push",
  "wallet",
  "receipt",
  "shift-sales",
  "my-shift",
  "cashbox",
  "open-tab-charges",
  "pending-pay-later",
  "open-visits",
];

export function shouldDehydrateQuery(query: Query) {
  if (query.state.status !== "success") return false;
  if (query.state.data == null) return false;
  const flat = JSON.stringify(query.queryKey).toLowerCase();
  for (const frag of DENY_KEY_FRAGMENTS) {
    if (flat.includes(frag)) return false;
  }
  return true;
}

// IndexedDB-backed async storage adapter for the persist-client plugin.
function makeIdbStorage(prefix: string): AsyncStorage<string> {
  return {
    getItem: (key) => get<string>(`${prefix}:${key}`).then((v) => v ?? null),
    setItem: async (key, value) => { await set(`${prefix}:${key}`, value); },
    removeItem: async (key) => { await del(`${prefix}:${key}`); },
  };
}

export function makePersister(scopeKey: string) {
  return createAsyncStoragePersister({
    storage: makeIdbStorage("aquapool:rq"),
    key: scopeKey,
    throttleTime: 1000,
  });
}

// Best-effort cleanup of all our persisted query buckets, used on sign-out
// so a shared cashier device never leaks the previous user's cached data.
export async function clearAllPersistedCaches() {
  try {
    const { keys, del: kdel } = await import("idb-keyval");
    const allKeys = await keys();
    await Promise.all(
      allKeys
        .filter((k) => typeof k === "string" && k.startsWith("aquapool:rq:"))
        .map((k) => kdel(k as string)),
    );
  } catch {
    /* ignore */
  }
}
