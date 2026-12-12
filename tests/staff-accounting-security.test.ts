import { test, expect } from "bun:test";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The configured app connection is required");
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const rpc = (name: string, body: object) => fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });

test("visitors cannot permanently delete staff through the account service", async () => {
  const response = await fetch(`${url}/functions/v1/admin-users`, {
    method: "POST", headers,
    body: JSON.stringify({ action: "remove", tenant_id: crypto.randomUUID(), user_id: crypto.randomUUID() }),
  });
  expect([401, 403]).toContain(response.status);
});

test("clients cannot use the retired role-only staff deletion RPC", async () => {
  const response = await rpc("admin_remove_staff", { _user_id: crypto.randomUUID() });
  expect(response.ok).toBe(false);
});

test("visitors cannot change a staff role through the atomic role service", async () => {
  const response = await rpc("set_staff_role_atomic", { _tenant_id: crypto.randomUUID(), _user_id: crypto.randomUUID(), _role: "tenant_admin" });
  expect(response.ok).toBe(false);
});

test("visitors cannot open a cashbox and receive payments", async () => {
  const response = await rpc("open_shift", { _opening_float: 0 });
  expect(response.ok).toBe(false);
});

test("visitors cannot read profit and loss", async () => {
  const response = await rpc("monthly_pnl", { _year: 2026, _month: 12 });
  expect(response.ok).toBe(false);
});

test("visitors cannot access financial tables", async () => {
  for (const table of ["sales", "expenses", "tenant_wallets", "wallet_ledger"]) {
    const response = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, { headers });
    if (response.ok) expect(await response.json()).toEqual([]);
    else expect([401, 403]).toContain(response.status);
  }
});
