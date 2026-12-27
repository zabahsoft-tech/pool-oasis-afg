import { normalizePhone, normalizeWhatsApp } from '@/lib/phone';

export type DesktopSupportContact = { email?: string; emailHref?: string; phone?: string; whatsapp?: string };

// Only the already-published Contact Us footer is public. Do not read private
// platform_settings or use default/sample addresses when the CMS has no value.
export function desktopSupportContact(published: unknown): DesktopSupportContact {
  if (!published || typeof published !== 'object' || Array.isArray(published)) return {};
  const footer = (published as {footer?: unknown}).footer;
  if (!footer || typeof footer !== 'object' || Array.isArray(footer)) return {};
  const source = footer as Record<string, unknown>;
  const contact: DesktopSupportContact = {};
  if (typeof source.email === 'string') {
    const email = source.email.trim();
    if (email.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email)) {
      const at = email.lastIndexOf('@');
      contact.email = email;
      contact.emailHref = `mailto:${encodeURIComponent(email.slice(0, at))}@${email.slice(at + 1)}`;
    }
  }
  try { if (typeof source.phone === 'string') contact.phone = normalizePhone(source.phone) || undefined; } catch { /* Omit invalid legacy contacts. */ }
  try { if (typeof source.whatsapp === 'string') contact.whatsapp = normalizeWhatsApp(source.whatsapp) || undefined; } catch { /* Never use an arbitrary CMS URL. */ }
  return contact;
}
