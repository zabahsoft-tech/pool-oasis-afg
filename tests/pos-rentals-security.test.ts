import { test, expect } from "bun:test";
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The configured app connection is required");
for (const [name, body] of Object.entries({
  save_rental_item: { _id: null, _name: "Life jacket", _total_qty: 10, _price: 50, _active: true },
  issue_equipment_rental: { _visit_id: crypto.randomUUID(), _item_id: crypto.randomUUID(), _qty: 1 },
  return_equipment_rental: { _rental_id: crypto.randomUUID() },
  delete_rental_item: { _id: crypto.randomUUID() },
})) {
  test(`anonymous callers cannot use ${name}`, async () => {
    const response = await fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    expect(response.ok).toBe(false);
    expect([401, 403]).toContain(response.status);
  });
}