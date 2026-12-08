import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { phoneSchema } from "../_shared/phone.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status });

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("get"), username: z.string().min(1).max(40), page: z.string().max(60).optional().nullable() }),
  z.object({
    action: z.literal("contact"),
    username: z.string().min(1).max(40),
    name: z.string().trim().min(1).max(120),
    phone: phoneSchema.optional().nullable(),
    email: z.string().trim().email().max(200).optional().or(z.literal("")).nullable(),
    message: z.string().trim().min(1).max(2000),
    website: z.string().max(0).optional(), // honeypot
  }),
]);

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const MEDIA = "tenant-site-media";

async function sign(bucket: string, path: string) {
  const { data } = await admin.storage.from(bucket).createSignedUrl(path, 60 * 60 * 24);
  return data?.signedUrl ?? null;
}

// Media references inside blocks are stored as "media:<path>"; replace with signed URLs.
async function signMedia(value: unknown, tenantId: string): Promise<unknown> {
  if (typeof value === "string" && value.startsWith("media:")) {
    const path = value.slice(6);
    if (!path.startsWith(tenantId + "/")) return null;
    return await sign(MEDIA, path);
  }
  if (Array.isArray(value)) return Promise.all(value.map((v) => signMedia(v, tenantId)));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = await signMedia(v, tenantId);
    return out;
  }
  return value;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.issues.some(issue => issue.message === "invalid_phone") ? "invalid_phone" : "invalid_input", details: parsed.error.flatten().fieldErrors }, 400);
  const b = parsed.data;
  const username = b.username.replace(/^@/, "").toLowerCase();

  const { data: tenant } = await admin.from("tenants").select("id, logo_url, slug").ilike("username", username).eq("status", "active").maybeSingle();
  if (!tenant) return json({ error: "not_found" }, 404);

  if (b.action === "contact") {
    if (b.website) return json({ ok: true });
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await admin.from("tenant_site_messages").select("id", { count: "exact", head: true })
      .eq("tenant_id", tenant.id).gte("created_at", since);
    if ((count ?? 0) >= 20) return json({ error: "rate_limited" }, 429);
    const { error } = await admin.from("tenant_site_messages").insert({
      tenant_id: tenant.id, name: b.name, phone: b.phone || null, email: b.email || null, message: b.message,
    });
    if (error) return json({ error: "save_failed" }, 500);
    return json({ ok: true });
  }

  const { data, error } = await admin.rpc("get_public_site", { _username: username, _page: b.page ?? null });
  if (error) return json({ error: "load_failed" }, 500);
  if (!data) return json({ error: "not_found" }, 404);
  const site = data as Record<string, any>;
  if (site.tenant) {
    const logo = tenant.logo_url;
    site.tenant.slug = tenant.slug;
    site.tenant.logo_url = logo ? (/^https?:/i.test(logo) ? logo : await sign("tenant-logos", logo)) : null;
  }
  if (site.page) {
    site.page.blocks = await signMedia(site.page.blocks, tenant.id);
    site.page.seo_image = await signMedia(site.page.seo_image, tenant.id);
  }
  if (site.theme) site.theme = await signMedia(site.theme, tenant.id);
  return json(site);
});
