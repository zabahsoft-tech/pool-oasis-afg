import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import {
  serviceClient,
  chatIdentity,
  authorizedChat,
  safeChatRows,
} from "../_shared/help-history.ts";
const input = z
  .object({
    action: z.enum(["bootstrap", "create", "list", "read", "delete"]),
    visitorToken: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    id: z.string().uuid().optional(),
    lang: z.enum(["en", "fa-AF", "ps"]).optional(),
    filterLang: z.enum(["en", "fa-AF", "ps"]).optional(),
    admin: z.boolean().default(false),
    search: z.string().max(200).default(""),
    offset: z.number().int().min(0).max(100000).default(0),
    before: z.number().int().positive().optional(),
  })
  .strict();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const raw = await req.text();
    if (raw.length > 5000) return json({ error: "invalid_request" }, 413);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "invalid_request" }, 400);
    }
    const parsed = input.safeParse(body);
    if (!parsed.success) return json({ error: "invalid_request" }, 400);
    const b = parsed.data,
      identity = await chatIdentity(req, b.visitorToken),
      client = serviceClient();
    if (b.admin && !identity.admin) return json({ error: "forbidden" }, 403);
    if (b.action === "bootstrap") {
      if (identity.userId) return json({ account: true });
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      return json({
        visitorToken: Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join(""),
      });
    }
    if (!identity.userId && !identity.visitorHash) return json({ error: "unauthorized" }, 401);
    if (b.action === "create") {
      const { data, error } = await client
        .from("help_conversations")
        .insert({
          owner_user_id: identity.userId,
          visitor_hash: identity.visitorHash,
          lang: b.lang || "en",
        })
        .select("id,title,lang,created_at,updated_at")
        .single();
      if (error) throw error;
      return json({ chat: data });
    }
    if (b.action === "list") {
      const { data, error } = await client.rpc("help_chat_list", {
        _owner: identity.userId,
        _hash: identity.visitorHash,
        _admin: b.admin,
        _search: b.search,
        _lang: b.filterLang || null,
        _offset: b.offset,
      });
      if (error) throw error;
      return json({ chats: data });
    }
    if (!b.id) return json({ error: "invalid_request" }, 400);
    const chat = await authorizedChat(client, b.id, identity, b.admin);
    if (b.action === "delete") {
      const { error } = await client.rpc("help_chat_delete", {
        _id: b.id,
        _actor: b.admin ? identity.userId : null,
      });
      if (error) throw error;
      return json({ deleted: true });
    }
    let query = client
      .from("help_chat_messages")
      .select("id,turn,role,body,sources,status,error_code,privileged,created_at")
      .eq("conversation_id", b.id)
      .order("turn", { ascending: false })
      .order("role")
      .limit(40);
    if (b.before) query = query.lt("turn", b.before);
    if (!identity.admin) query = query.eq("privileged", false);
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data || []).sort((a, b) => a.turn - b.turn || (a.role === "user" ? -1 : 1));
    return json({
      chat: {
        id: chat.id,
        title: identity.admin ? chat.title : "",
        lang: chat.lang,
        updated_at: chat.updated_at,
      },
      messages: safeChatRows(rows, identity.admin, chat.active_until),
      hasOlder: rows.length === 40,
      active: !!chat.active_request && Date.parse(chat.active_until) > Date.now(),
    });
  } catch (e) {
    const code = e instanceof Error ? e.message : "failed";
    return json(
      { error: ["unauthorized", "forbidden", "not_found"].includes(code) ? code : "failed" },
      code === "unauthorized" ? 401 : code === "forbidden" ? 403 : code === "not_found" ? 404 : 500,
    );
  }
});
