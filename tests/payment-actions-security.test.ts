import { test, expect } from "bun:test";
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The configured app connection is required");
for (const remove of [false, true]) {
  test(`anonymous callers cannot ${remove ? "remove" : "edit"} an unpaid visit charge`, async () => {
    const response = await fetch(`${url}/rest/v1/rpc/manage_unpaid_visit_charge`, {
      method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ _charge_id: crypto.randomUUID(), _reason: "Anonymous action", _delete: remove, _qty: 1, _unit_price: 100 }),
    });
    expect(response.ok).toBe(false);
    expect([401, 403, 404]).toContain(response.status);
  });
}