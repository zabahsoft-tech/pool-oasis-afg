import { describe, expect, it } from "vitest";

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const headers = { apikey: key ?? "", Authorization: `Bearer ${key ?? ""}`, "Content-Type": "application/json" };

const internalRpc = (name: string, body: object) =>
  fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });

describe("super-admin pool maintenance security", () => {
  it("rejects anonymous reset calls against the internal RPC", async () => {
    const response = await internalRpc("super_admin_reset_tenant", {
      _actor_id: crypto.randomUUID(), _tenant_id: crypto.randomUUID(),
      _confirmation: "Test pool", _reason: "Owner requested reset",
    });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects anonymous permanent deletion calls against the internal RPC", async () => {
    const response = await internalRpc("super_admin_delete_tenant", {
      _actor_id: crypto.randomUUID(), _tenant_id: crypto.randomUUID(),
      _confirmation: "Test pool", _reason: "Owner requested deletion",
    });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("requires a user session on the maintenance edge function", async () => {
    const response = await fetch(`${url}/functions/v1/admin-tenants`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "preview", tenant_id: crypto.randomUUID() }),
    });
    expect(response.status).toBe(401);
  });
});
