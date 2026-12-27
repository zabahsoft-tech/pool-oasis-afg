import type { HelpCenter } from './model';
export function normalizeHelp(text: string) {
  return text.toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[۰-۹٠-٩]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.includes(c) ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c) : '٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
    .replace(/[\u064b-\u065f\u0670\u0640\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
}
export type HelpResult = { key: string; url: string; title: string; text: string; section: string; faq: boolean; score: number };
export function searchHelp(data: HelpCenter, query: string): HelpResult[] {
  const terms = normalizeHelp(query).split(' ').filter(Boolean);
  if (!terms.length) return [];
  const entries: HelpResult[] = [
    ...data.articles.map(a => ({ key: a.id, url: `/docs/${a.section}/${a.slug}`, title: a.title, text: `${a.summary}\n${a.body}`, section: data.sections.find(s => s.slug === a.section)?.title || a.section, faq: false, score: 0 })),
    ...data.faqs.map(f => ({ key: f.id, url: `/docs/faq#${f.slug}`, title: f.question, text: f.answer, section: f.category, faq: true, score: 0 }))
  ];
  return entries.map(e => {
    const title = normalizeHelp(e.title), text = normalizeHelp(e.text);
    const headings = normalizeHelp(e.text.split('\n').filter(l => l.startsWith('#')).join(' '));
    return { ...e, score: terms.every(t => title.includes(t) || text.includes(t)) ? terms.reduce((n, t) => n + (title.includes(t) ? 10 : headings.includes(t) ? 5 : 1), 0) : 0 };
  }).filter(e => e.score > 0).sort((a, b) => b.score - a.score);
}
// Map normalized matches back to original characters, including RTL marks and digits.
export function helpMatches(text: string, query: string): [number, number][] {
  const terms = normalizeHelp(query).split(' ').filter(Boolean);
  const chars: string[] = [], map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = normalizeHelp(text[i]);
    if (c) { chars.push(c); map.push(i); }
    else if (/\s/.test(text[i])) { chars.push(' '); map.push(i); }
  }
  const normalized = chars.join('');
  const spans: [number, number][] = [];
  for (const term of terms) {
    let i = normalized.indexOf(term);
    while (i !== -1) { spans.push([map[i], map[i + term.length - 1] + 1]); i = normalized.indexOf(term, i + term.length); }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const span of spans) {
    const last = out[out.length - 1];
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]); else out.push(span);
  }
  return out;
}
export function helpExcerpt(text: string, query: string) {
  const clean = text.replace(/(?:^|\n)[#!>\d.*-]+\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const start = Math.max(0, (helpMatches(clean, query)[0]?.[0] || 0) - 65);
  return `${start ? '…' : ''}${clean.slice(start, start + 230)}${clean.length > start + 230 ? '…' : ''}`;
}
