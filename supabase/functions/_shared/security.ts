import { createClient } from "npm:@supabase/supabase-js@2";

export async function authenticatedCaller(req: Request) {
  const authorization = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!authorization?.startsWith("Bearer ") || !url || !key) return null;
  const client = createClient(url, key, { global: { headers: { Authorization: authorization } } });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await client.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (profile?.active !== true) return null;
  return { client, userId: data.user.id };
}

/** Only navigation inside this app may be included in staff messages. */
export function safeNotificationLink(value: unknown, origin: string): string | null {
  if (typeof value !== "string" || /[\x00-\x20\x7f\\]/.test(value)) return null;
  try {
    const base = new URL(origin);
    const url = new URL(value, base);
    return url.protocol === "https:" && url.origin === base.origin && !url.username && !url.password
      ? url.href : null;
  } catch { return null; }
}

export function escapeTelegram(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}