import { expect, test } from "bun:test";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The configured app connection is required");
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

const cases = [
  ["cancel_standalone_membership", { _membership_id: crypto.randomUUID(), _reason: "Anonymous cancellation" }],
  ["archive_package", { _package_id: crypto.randomUUID() }],
  ["correct_pos_sale", { _sale_id: crypto.randomUUID(), _reason: "Anonymous correction", _items: null, _payment_method: null, _discount: 0 }],
  ["create_pos_sale", { _customer_id: null, _payment_method: "cash", _discount: 0, _items: [{ kind: "entry", qty: 1, unit_price: 100 }], _tab_charge_ids: [], _entry_visit_id: null }],
  ["set_customer_archived", { _customer_id: crypto.randomUUID(), _archived: true, _reason: "Anonymous archive" }],
  ["customer_deletion_preview", { _customer_id: crypto.randomUUID() }],
  ["delete_customer_permanently", { _customer_id: crypto.randomUUID(), _member_code: "INVALID" }],
] as const;

for (const [fn, body] of cases) {
  test(`anonymous users cannot call ${fn}`, async () => {
    const response = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: JSON.stringify(body) });
    expect(response.ok).toBe(false);
    expect([400, 401, 403, 404]).toContain(response.status);
  });
}
