import { describe, expect, it } from 'vitest';
import { normalizeHelp, searchHelp, helpMatches } from '../src/lib/help/search';
import { parseHelp, helpSlug, helpTranslations, translationMissing, translationNeedsReview, type HelpCenter } from '../src/lib/help/model';
const help: HelpCenter = {
 sections: [{ slug: 'staff', title: 'Staff', icon: 'Users', description: '', audience: 'public' }],
 articles: [
  { id: '1', section: 'staff', slug: 'salary', title: 'Set salaries', summary: '', body: '## Rules\nAn owner alone can change their own salary.', updated_at: '', audience: 'public' },
  { id: '2', section: 'staff', slug: 'payroll', title: 'Salary and payroll', summary: '', body: 'Check attendance first.', updated_at: '', audience: 'public' }
 ], faqs: [{ id: '3', category: 'staff', slug: 'owner', question: 'Who sets an owner salary?', answer: 'A different manager, unless the owner is the sole manager.' }]
};
describe('help center rules', () => {
 it('searches words inside guide bodies and FAQ answers, not just titles', () => {
  expect(searchHelp(help, 'alone').map(r => r.key)).toEqual(['1']);
  expect(searchHelp(help, 'sole manager').map(r => r.key)).toEqual(['3']);
 });
 it('ranks title matches above body matches and requires every search word', () => {
  expect(searchHelp(help, 'salary').findIndex(r => r.key === '2')).toBeLessThan(searchHelp(help, 'salary').findIndex(r => r.key === '1'));
  expect(searchHelp(help, 'salary impossible')).toEqual([]);
 });
 it('normalizes Dari/Arabic letter variants, diacritics, ZWNJ and both digit scripts', () => {
  expect(normalizeHelp('كِليد ۱۲٣')).toBe(normalizeHelp('کلید 123'));
  expect(normalizeHelp('پرداخت\u200cشده')).toBe(normalizeHelp('پرداختشده'));
 });
 it('highlights original text even when searching a normalized variant', () => {
  const s = 'قیمت ۱۲۳ افغانی';
  expect(helpMatches(s, '123').map(([a,b]) => s.slice(a,b))).toEqual(['۱۲۳']);
 });
 it('creates distinct heading anchors and groups numbered steps', () => {
  const blocks = parseHelp('## Steps\n1. Open\n2. Save\n## Steps\n! Do not duplicate\n> Tip');
  expect(blocks.filter(b => b.type === 'h').map(b => b.id)).toEqual(['heading-0','heading-2']);
  expect(blocks[1].items).toEqual(['Open','Save']);
  expect(blocks[3].type).toBe('warn');
 });
 it('marks any language without a title or body as missing', () => {
  expect(translationMissing({ en: { title: 'Guide', body: 'Steps' }, 'fa-AF': { title: 'راهنما', body: ' ' } }, 'article')).toEqual(['fa-AF', 'ps']);
  expect(translationMissing({ en: { question: 'Why?', answer: 'Because' }, 'fa-AF': { question: 'چرا؟', answer: 'دلیل' }, ps: { question: 'ولې؟', answer: 'ځواب' } }, 'faq')).toEqual([]);
 });
 it('flags unchanged translations when any other language is edited', () => {
  const published = { en: { title: 'Guide', body: 'Old' }, 'fa-AF': { title: 'راهنما', body: 'متن' }, ps: { title: 'لارښود', body: 'متن' } };
  const draft = { ...published, 'fa-AF': { ...published['fa-AF'], body: 'متن جدید' } };
  expect(translationNeedsReview(draft, published, 'ps')).toBe(true);
  expect(translationNeedsReview(draft, published, 'en')).toBe(true);
  expect(translationNeedsReview(draft, published, 'fa-AF')).toBe(false);
 });
 it('rejects invalid links, excessive content and nontext data in drafts', () => {
  expect(helpSlug.safeParse('../bad').success).toBe(false);
  expect(helpSlug.safeParse('night-shifts').success).toBe(true);
  expect(helpTranslations.safeParse({ en: { body: 'x'.repeat(80001) } }).success).toBe(false);
  expect(helpTranslations.safeParse({ en: { body: { html: 'text' } } }).success).toBe(false);
 });
});
