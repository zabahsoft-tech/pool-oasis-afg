import { test, expect } from "bun:test";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Test requires the configured app connection");
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const rpc = (name: string, body: object) =>
  fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });

test("visitors cannot create a pool for themselves", async () => {
  const r = await rpc("create_own_tenant", { _name: "x", _city: "", _phone: "" });
  expect(r.ok).toBe(false);
});
test("visitors cannot approve join requests", async () => {
  const r = await rpc("approve_join_request", { _id: crypto.randomUUID(), _tenant_id: crypto.randomUUID(), _role: "tenant_admin" });
  expect(r.ok).toBe(false);
});
test("visitors cannot read join requests", async () => {
  const r = await fetch(`${url}/rest/v1/tenant_join_requests?select=*`, { headers });
  if (r.ok) expect(await r.json()).toEqual([]);
  else expect([401, 403]).toContain(r.status);
});
