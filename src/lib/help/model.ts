import { z } from 'zod';
export const HELP_LANGS = ['en', 'fa-AF', 'ps'] as const;
export type HelpLang = typeof HELP_LANGS[number];
export type HelpTranslation = { title?: string; summary?: string; body?: string; question?: string; answer?: string };
export type HelpTranslations = Partial<Record<HelpLang, HelpTranslation>>;
export type HelpSection = { slug: string; title: string; description: string; icon: string; audience: string };
export type HelpArticle = { id: string; section: string; slug: string; title: string; summary: string; body: string; updated_at: string; audience: string };
export type HelpFaq = { id: string; category: string; slug: string; question: string; answer: string };
export type HelpCenter = { sections: HelpSection[]; articles: HelpArticle[]; faqs: HelpFaq[] };
export const helpSlug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/);
const translation = z.object({ title: z.string().max(1200).optional(), summary: z.string().max(1200).optional(), body: z.string().max(80000).optional(), question: z.string().max(1200).optional(), answer: z.string().max(80000).optional() }).strict();
export const helpTranslations = z.object({ en: translation.optional(), 'fa-AF': translation.optional(), ps: translation.optional() }).strict();
export function translationMissing(draft: HelpTranslations, kind: 'article' | 'faq') {
  return HELP_LANGS.filter(l => !draft[l]?.[kind === 'faq' ? 'question' : 'title']?.trim() || !draft[l]?.[kind === 'faq' ? 'answer' : 'body']?.trim());
}
export type HelpBlock = { type: 'h' | 'p' | 'ol' | 'ul' | 'note' | 'warn'; text: string; id: string; items?: string[] };
export function parseHelp(text = ''): HelpBlock[] {
  const out: HelpBlock[] = [];
  for (const line of text.split('\n').map(s => s.trim()).filter(Boolean)) {
    const heading = /^#{1,3}\s+(.+)/.exec(line);
    const num = /^\d+[.)]\s+(.+)/.exec(line);
    const bullet = /^[-*]\s+(.+)/.exec(line);
    const type: HelpBlock['type'] = heading ? 'h' : num ? 'ol' : bullet ? 'ul' : line.startsWith('! ') ? 'warn' : line.startsWith('> ') ? 'note' : 'p';
    const clean = heading?.[1] || num?.[1] || bullet?.[1] || (type === 'warn' || type === 'note' ? line.slice(2) : line);
    const last = out[out.length - 1];
    if ((type === 'ol' || type === 'ul') && last?.type === type) last.items!.push(clean);
    else out.push({ type, text: clean, id: `heading-${out.length}`, ...((type === 'ol' || type === 'ul') ? { items: [clean] } : {}) });
  }
  return out;
}
export function translationNeedsReview(draft: HelpTranslations, published: HelpTranslations | null, language: HelpLang) {
  if (!published || JSON.stringify(draft[language]) !== JSON.stringify(published[language])) return false;
  return HELP_LANGS.some(l => l !== language && JSON.stringify(draft[l]) !== JSON.stringify(published[l]));
}
