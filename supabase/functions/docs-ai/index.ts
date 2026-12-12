import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { GatewayError, streamChatCompletion } from "npm:@lovable.dev/ai-gateway";
import type {} from "../_shared/ai-gateway/models.d.ts";
import { authenticatedCaller } from "../_shared/security.ts";
import { assistantInput, assistantMessages } from "./input.ts";

const json = (error: string, status: number) => new Response(JSON.stringify({ error }), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json("method_not_allowed", 405);
  try {
    const caller = await authenticatedCaller(req);
    if (!caller) return json("unauthorized", 401);
    const { data: roles, error } = await caller.client.from("user_roles").select("role").eq("user_id", caller.userId);
    if (error || !roles?.some((row) => row.role === "super_admin" || row.role === "tenant_admin")) {
      return json("not_authorized", 403);
    }
    const raw = await req.text();
    if (raw.length > 400000) return json("invalid_request", 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json("invalid_request", 400); }
    const parsed = assistantInput.safeParse(body);
    if (!parsed.success) return json("invalid_request", 400);
    const upstream = await streamChatCompletion({
      model: "google/gemini-3-flash-preview",
      messages: assistantMessages(parsed.data),
    });
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const event of upstream) {
            if ("choices" in event) {
              const text = event.choices[0]?.delta?.content;
              if (text) controller.enqueue(new TextEncoder().encode(text));
            }
          }
          controller.close();
        } catch (error) {
          console.error("document assistant stream failed", error instanceof GatewayError ? error.code : "stream_failed");
          controller.error(new Error("generation_failed"));
        }
      },
    });
    return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8" } });
  } catch (error) {
    const status = error instanceof GatewayError && [402, 429].includes(error.httpStatus ?? 0) ? error.httpStatus ?? 500 : 500;
    console.error("document assistant failed", error instanceof GatewayError ? error.code : "request_failed");
    return json("generation_failed", status);
  }
});
