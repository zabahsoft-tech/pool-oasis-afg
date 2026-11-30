import { test, expect } from "bun:test";

// Exercise the real anonymous Data API, not a mocked permission check.
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Test requires the configured app connection");
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

test("anonymous visitors cannot read full platform settings", async () => {
  const response = await fetch(`${url}/rest/v1/platform_settings?select=*`, { headers });
  if (response.ok) expect(await response.json()).toEqual([]);
  else expect([401, 403]).toContain(response.status);
});

test("public branding exposes visual fields but no support contact details", async () => {
  const response = await fetch(`${url}/rest/v1/rpc/get_public_branding`, { method: "POST", headers, body: "{}" });
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(Object.keys(data).sort()).toEqual([
    "brand_name", "brand_short_name", "favicon_url", "logo_dark_url", "logo_url", "og_image_url", "primary_color",
  ].sort());
});

for (const bucket of ["tenant-logos", "landing-media"]) {
  test(`anonymous visitors cannot enumerate private ${bucket} files`, async () => {
    const response = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
      method: "POST", headers, body: JSON.stringify({ prefix: "", limit: 100 }),
    });
    if (response.ok) expect(await response.json()).toEqual([]);
    else expect([400, 401, 403]).toContain(response.status);
  });
}