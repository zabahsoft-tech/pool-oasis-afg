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