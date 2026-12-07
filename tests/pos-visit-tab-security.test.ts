import { expect, test } from "bun:test";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The configured app connection is required");
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

test("anonymous callers cannot add POS items to a visit", async () => {
  const response = await fetch(`${url}/rest/v1/rpc/add_pos_visit_charges`, {
    method: "POST", headers,
    body: JSON.stringify({ _visit_id: crypto.randomUUID(), _items: [{ kind: "product", ref_id: crypto.randomUUID(), qty: 1 }] }),
  });
  expect(response.ok).toBe(false);
  expect([401, 403, 404]).toContain(response.status);
});

test("anonymous callers cannot settle and close a visit", async () => {
  const response = await fetch(`${url}/rest/v1/rpc/checkout_visit`, {
    method: "POST", headers,
    body: JSON.stringify({ _visit_id: crypto.randomUUID(), _payment_method: "cash" }),
  });
  expect(response.ok).toBe(false);
  expect([401, 403, 404]).toContain(response.status);
});
