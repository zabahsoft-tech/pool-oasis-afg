import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { notifyOwner } from "npm:@lovable.dev/email-js@0.12.0";
import { phoneSchema } from "../_shared/phone.ts";

const schema = z.object({
  name: z.string().trim().min(1).max(100), email: z.string().trim().email().max(255),
  phone: phoneSchema.default(""), message: z.string().trim().min(1).max(3000),
  trap: z.string().max(200).default(""),
});
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  try {
    const raw = await req.text();
    if (raw.length > 16000) return reply(400, { error: "invalid_contact" });
    const parsed = schema.safeParse(JSON.parse(raw));
    if (!parsed.success) return reply(400, { error: "invalid_contact" });
    const { trap, ...fields } = parsed.data;
    if (trap) return reply(200, { ok: true });
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const id = crypto.randomUUID();
    const { error } = await admin.from("contact_submissions").insert({ id, ...fields });
    if (error) return reply(500, { error: "contact_save_failed" });
    const notification = await notifyOwner({ subject: "New ZPool website contact message", text: `Name: ${fields.name}\nEmail: ${fields.email}\nPhone: ${fields.phone}\n\n${fields.message}`, replyTo: fields.email }, { apiKey: Deno.env.get("LOVABLE_API_KEY"), idempotencyKey: `website-contact-${id}` });
    console.log("owner notification", JSON.stringify(notification));
    return reply(200, { ok: true });
  } catch { return reply(400, { error: "invalid_contact" }); }
});