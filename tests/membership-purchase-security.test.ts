import { expect, test } from "bun:test";

test("anonymous callers cannot purchase discounted memberships", async () => {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("The configured app connection is required");
  const response = await fetch(`${url}/rest/v1/rpc/purchase_customer_membership`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ _customer_id: crypto.randomUUID(), _package_id: crypto.randomUUID(), _discount_percent: 25, _payment_method: "cash" }),
  });
  expect(response.ok).toBe(false);
  expect([401, 403, 404]).toContain(response.status);
});