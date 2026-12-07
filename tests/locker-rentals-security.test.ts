import { test, expect } from "bun:test";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The configured app connection is required");
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const rpc = (name: string, body: object) => fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });

test("visitors cannot read customer locker rentals", async () => {
  const response = await fetch(`${url}/rest/v1/locker_rentals?select=*&limit=1`, { headers });
  if (response.ok) expect(await response.json()).toEqual([]);
  else expect([401, 403]).toContain(response.status);
});

test("visitors cannot assign a paid or pay-later locker", async () => {
  for (const paymentStatus of ["due", "paid"]) {
    const response = await rpc("assign_locker_rental", {
      _locker_id: crypto.randomUUID(),
      _customer_id: crypto.randomUUID(),
      _starts_on: "2026-12-05",
      _ends_on: "2026-12-31",
      _price: 100,
      _notes: null,
      _payment_status: paymentStatus,
      _payment_method: "cash",
    });
    expect(response.ok).toBe(false);
  }
});

test("visitors cannot record a locker payment", async () => {
  const response = await rpc("settle_locker_rental", { _id: crypto.randomUUID(), _payment_method: "cash" });
  expect(response.ok).toBe(false);
});

test("visitors cannot end a locker rental", async () => {
  const response = await rpc("end_locker_rental", { _id: crypto.randomUUID() });
  expect(response.ok).toBe(false);
});
