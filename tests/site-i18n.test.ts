import { describe, it, expect } from 'bun:test';
import { tr, resolveProps, setLocal, socialUrl, readSettings } from '../src/features/site/i18n';
describe('site localization', () => {
  it('falls back to the main language, then any filled value', () => {
    expect(tr({ en: 'Hi', fa: 'سلام' }, 'fa', 'en')).toBe('سلام');
    expect(tr({ en: 'Hi' }, 'ps', 'en')).toBe('Hi');
    expect(tr({ fa: 'سلام' }, 'ps', 'en')).toBe('سلام');
    expect(tr('legacy', 'ps', 'en')).toBe('legacy');
  });
  it('resolves nested list items', () => {
    expect(resolveProps({ items: [{ title: { en: 'A', ps: 'الف' } }] }, 'ps', 'en')).toEqual({ items: [{ title: 'الف' }] });
  });
  it('keeps legacy text when adding a translation', () => {
    expect(setLocal('Hello', 'fa', 'en', 'سلام')).toEqual({ en: 'Hello', fa: 'سلام' });
    expect(setLocal('Hello', 'en', 'en', 'Hi')).toBe('Hi');
  });
  it('normalises social links', () => {
    expect(socialUrl('instagram', '@amu.pool')).toBe('https://instagram.com/amu.pool');
    expect(socialUrl('whatsapp', '+93 700 123 456')).toBe('https://wa.me/93700123456');
    expect(socialUrl('tiktok', 'amupool')).toBe('https://tiktok.com/@amupool');
    expect(socialUrl('email', 'bad')).toBeNull();
  });
  it('always enables the main language', () => {
    expect(readSettings({ default_lang: 'fa', languages: ['en'] }).languages).toEqual(['fa', 'en']);
  });
});
