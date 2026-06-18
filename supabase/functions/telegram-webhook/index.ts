import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

async function deriveSecret(key: string): Promise<string> {
  const data = new TextEncoder().encode(`telegram-webhook:${key}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function safeEqual(a: string | null, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function sendMessage(chat_id: number, text: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY")!;
  await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id, text, parse_mode: "HTML" }),
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!TELEGRAM_API_KEY) return new Response("Not configured", { status: 500 });
  const expected = await deriveSecret(TELEGRAM_API_KEY);
  if (!safeEqual(req.headers.get("X-Telegram-Bot-Api-Secret-Token"), expected)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const update = await req.json().catch(() => null);
  const msg = update?.message ?? update?.edited_message;
  if (!msg?.chat?.id) return new Response("ok");
  const chatId = msg.chat.id as number;
  const text: string = msg.text ?? "";

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    if (text.startsWith("/start")) {
      const parts = text.trim().split(/\s+/);
      const code = parts[1];
      if (!code) {
        await sendMessage(chatId, "👋 Welcome! Open the app → Settings → Notifications, click <b>Link Telegram</b>, then send the code you receive.");
        return new Response("ok");
      }
      const { data: row } = await supabase
        .from("telegram_link_codes")
        .select("*")
        .eq("code", code)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      if (!row) {
        await sendMessage(chatId, "❌ Invalid or expired code. Please generate a new one in the app.");
        return new Response("ok");
      }
      await supabase.from("telegram_links").upsert({
        user_id: row.user_id,
        tenant_id: row.tenant_id,
        chat_id: chatId,
        username: msg.from?.username ?? null,
        linked_at: new Date().toISOString(),
      });
      await supabase.from("telegram_link_codes").delete().eq("code", code);
      await sendMessage(chatId, "✅ Your Telegram account is now linked. You'll receive notifications here.");
    } else if (text.startsWith("/stop") || text.startsWith("/unlink")) {
      await supabase.from("telegram_links").delete().eq("chat_id", chatId);
      await sendMessage(chatId, "🔕 Unlinked. You will no longer receive notifications.");
    } else if (text.startsWith("/help")) {
      await sendMessage(chatId, "Commands:\n/start &lt;code&gt; — link account\n/stop — unlink\n/help — this message");
    }
  } catch (e) {
    console.error("webhook error", e);
  }

  return new Response("ok");
});
