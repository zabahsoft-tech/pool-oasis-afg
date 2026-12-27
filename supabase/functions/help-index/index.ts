import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { authenticatedCaller } from "../_shared/security.ts";
import { ensureIndex } from "../_shared/help-index.ts";
import { z } from "npm:zod@3";
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
  try {
    const caller = await authenticatedCaller(req);
    if (!caller) return reply({ error: "unauthorized" }, 401);
    const { data: admin, error } = await caller.client.rpc("is_super_admin");
    if (error || admin !== true) return reply({ error: "forbidden" }, 403);
    const parsed = z
      .object({})
      .strict()
      .safeParse(await req.json());
    if (!parsed.success) return reply({ error: "invalid_request" }, 400);
    const client = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    let added = 0;
    for (const lang of ["en", "fa-AF", "ps"]) added += await ensureIndex(client, lang, true);
    return reply({ added });
  } catch {
    return reply({ error: "index_failed" }, 500);
  }
});
