import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { localizeTelegramNotification, normalizeLanguage } from "./localization.ts";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

const KIND_EMOJI: Record<string, string> = {
  low_stock: "📦",
  membership_expiring: "⏰",
  shift_variance: "💵",
  daily_summary: "📊",
  sale_completed: "🛒",
  cashbox_closed: "🔒",
  support_message: "💬",
  announcement: "📣",
};

async function sendTelegram(chat_id: number, html: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY")!;
  const res = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id, text: html, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  if (!res.ok) console.error("telegram send failed", res.status, await res.text());
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  try {
    const { notification_id } = await req.json();
    if (!notification_id) return new Response("ok");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: n } = await supabase
      .from("system_notifications")
      .select("*")
      .eq("id", notification_id)
      .maybeSingle();
    if (!n) return new Response("not_found");

    // Determine recipient users (tenant_admins of the tenant, plus shopkeeper/receptionist when matching audience)
    const audienceRoles: Record<string, string[]> = {
      tenant_admin: ["tenant_admin"],
      shopkeeper: ["shopkeeper"],
      receptionist: ["receptionist"],
      staff: ["tenant_admin", "shopkeeper", "receptionist"],
      user: [],
      customer: ["customer"],
    };
    const roles = audienceRoles[n.audience as string] ?? [];

    let userIds: string[] = [];
    if (n.user_id) {
      userIds = [n.user_id];
    } else if (roles.length > 0) {
      const { data: rs } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("tenant_id", n.tenant_id)
        .in("role", roles);
      userIds = Array.from(new Set((rs ?? []).map((r: any) => r.user_id)));
    }

    if (userIds.length === 0) return new Response("ok");

    const financialKinds = new Set(["sale_completed", "cashbox_closed", "shift_variance", "daily_summary"]);
    if (financialKinds.has(n.kind)) {
      const { data: financeRoles } = await supabase
        .from("user_roles")
        .select("user_id, role, accounting_access")
        .eq("tenant_id", n.tenant_id)
        .in("user_id", userIds);
      const { data: activeProfiles } = await supabase
        .from("profiles")
        .select("id")
        .in("id", userIds)
        .eq("active", true);
      const active = new Set((activeProfiles ?? []).map((profile: any) => profile.id));
      const financeUsers = new Set((financeRoles ?? [])
        .filter((row: any) => active.has(row.user_id) && (row.role === "tenant_admin" || ["view", "manage"].includes(row.accounting_access)))
        .map((row: any) => row.user_id));
      userIds = userIds.filter((id) => financeUsers.has(id));
      if (userIds.length === 0) return new Response("ok");
    }

    // Filter by telegram preference
    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("user_id,enabled")
      .in("user_id", userIds)
      .eq("kind", n.kind)
      .eq("channel", "telegram");
    const disabled = new Set((prefs ?? []).filter((p: any) => !p.enabled).map((p: any) => p.user_id));
    const allowed = userIds.filter((u) => !disabled.has(u));
    if (allowed.length === 0) return new Response("ok");

    // Telegram links for allowed users
    const { data: links } = await supabase
      .from("telegram_links")
      .select("user_id,chat_id")
      .in("user_id", allowed);
    if (!links?.length) return new Response("ok");

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id,preferred_language")
      .in("id", links.map((link: any) => link.user_id));
    const languageByUser = new Map(
      (profiles ?? []).map((profile: any) => [profile.id, normalizeLanguage(profile.preferred_language)]),
    );

    const emoji = KIND_EMOJI[n.kind] ?? "🔔";
    await Promise.all(links.map((l: any) => {
      const language = languageByUser.get(l.user_id) ?? "en";
      const text = localizeTelegramNotification(n, language);
      const link = n.link
        ? `\n\n<a href="${esc(n.link)}">${language === "fa" ? "باز کردن" : language === "ps" ? "پرانیستل" : "Open"}</a>`
        : "";
      const body = text.body ? `\n${esc(text.body)}` : "";
      const html = `${emoji} <b>${esc(text.title)}</b>${body}${link}`;
      return sendTelegram(Number(l.chat_id), html);
    }));

    return new Response(JSON.stringify({ sent: links.length }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String(e?.message ?? e) }), { status: 500 });
  }
});
