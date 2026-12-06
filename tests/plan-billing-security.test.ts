import { describe, expect, it } from "vitest";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const headers = { apikey: key ?? "", Authorization: `Bearer ${key ?? ""}`, "Content-Type": "application/json" };

const internalRpc = (name: string, body: object) =>
  fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });

describe("tenant billing security", () => {
  it("rejects anonymous purchase attempts against the internal atomic purchase RPC", async () => {
    const response = await internalRpc("_purchase_plan_for", {
      _tenant_id: crypto.randomUUID(), _user_id: crypto.randomUUID(),
      _plan_id: crypto.randomUUID(), _period: "monthly",
    });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects anonymous access to tenant billing usage and balances", async () => {
    const response = await internalRpc("tenant_billing_overview_for", { _tenant_id: crypto.randomUUID() });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects anonymous super-admin plan assignment", async () => {
    const response = await internalRpc("admin_set_tenant_plan", {
      _tenant_id: crypto.randomUUID(), _plan_id: crypto.randomUUID(), _paid_until: null,
    });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("requires a user session on the billing edge function", async () => {
    const response = await fetch(`${url}/functions/v1/tenant-billing`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "overview" }),
    });
    expect(response.status).toBe(401);
  });
});
