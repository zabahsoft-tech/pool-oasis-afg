import { z } from "zod";
import { phoneSchema } from "@/lib/phone";
export const contactSchema = z.object({
  name: z.string().trim().min(1).max(100), email: z.string().trim().email().max(255),
  phone: phoneSchema, message: z.string().trim().min(1).max(3000), trap: z.string().max(200),
});
export function safeSocialUrl(value: string) {
  try { const u = new URL(value); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password && value.length <= 2048 ? u.href : null; } catch { return null; }
}
export function validateContactSettings(footer: { email: string; mapUrl: string; social: { platform: string; href: string }[] }) {
  return (!footer.email || z.string().email().max(255).safeParse(footer.email).success)
    && (!footer.mapUrl || !!safeSocialUrl(footer.mapUrl)) && footer.social.length <= 20
    && footer.social.every((s) => !!s.platform.trim() && s.platform.length <= 40 && !!safeSocialUrl(s.href));
}
/**
 * Turns what a super admin types (@name, t.me/name or a full link) into a safe
 * Telegram address. Anything that is not a Telegram link returns null, so the
 * website never prints a QR code for another site.
 */
export function telegramChannelUrl(value: string | null | undefined): string | null {
  let text = (value ?? "").trim();
  if (!text || text.length > 300) return null;
  if (/^@[A-Za-z][A-Za-z0-9_]{3,31}$/.test(text)) text = `https://t.me/${text.slice(1)}`;
  else if (/^(t|telegram)\.me\//i.test(text)) text = `https://${text}`;
  try {
    const u = new URL(text);
    const host = u.hostname.toLowerCase();
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password || u.port) return null;
    if (!["t.me", "telegram.me"].includes(host)) return null;
    const path = u.pathname.replace(/\/+$/, "");
    if (!/^\/(\+[A-Za-z0-9_-]{6,64}|joinchat\/[A-Za-z0-9_-]{6,64}|(s\/)?[A-Za-z][A-Za-z0-9_]{3,31}(\/\d{1,10})?)$/.test(path)) return null;
    return `https://t.me${path}`;
  } catch { return null; }
}

/** The @name of a public channel, or null for private invite links. */
export function telegramHandle(url: string | null): string | null {
  const m = url?.match(/^https:\/\/t\.me\/(?:s\/)?([A-Za-z][A-Za-z0-9_]{3,31})(?:\/\d+)?$/);
  return m && m[1] !== "joinchat" ? `@${m[1]}` : null;
}
