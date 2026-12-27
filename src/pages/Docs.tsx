import { HelpAssistant } from '@/components/docs/HelpAssistant';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, BookOpen, ArrowRight, ArrowLeft, Menu, ChevronRight, HelpCircle, LifeBuoy, X } from 'lucide-react';
import { useHelpCenter, EMPTY_HELP } from '@/lib/help/api';
import { parseHelp } from '@/lib/help/model';
import { searchHelp, helpExcerpt, normalizeHelp } from '@/lib/help/search';
import { HelpBody, HelpHighlight } from '@/components/docs/HelpBody';
import { BrandLogo } from '@/components/BrandLogo';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { appDate } from '@/lib/dates/calendar';
import { useAuth } from '@/lib/auth/AuthContext';

// Keep previously shared guide links useful after reorganizing the guide.
const OLD: Record<string, string> = {
 'start/signin': 'start/signin', 'customer/booking': 'customers/booking', 'customer/memberships': 'customers/membership', 'customer/wallet': 'settings/wallet', 'customer/cust-notif': 'online/notifications',
 'reception/checkin': 'front-desk/checkin', 'reception/lockers': 'front-desk/lockers', 'reception/cashbox': 'sales/open-shift', 'shop/pos': 'sales/pos', 'shop/stock': 'stock/products', 'shop/expenses': 'money/expenses', 'shop/money-dividends': 'money/accounts',
 'admin/tenant-settings': 'settings/pool', 'admin/customers': 'front-desk/customers', 'admin/plans': 'settings/plans', 'admin/reports': 'money/reports', 'admin/announcements': 'online/announcements', 'admin/notif-prefs': 'online/notifications', 'admin/support': 'settings/support',
 'super/tenants': 'platform/tenants', 'super/platform-plans': 'platform/plans', 'super/health': 'platform/broadcast', 'super/broadcast': 'platform/broadcast', 'super/impersonation': 'platform/tenants',
 'notifications/events': 'online/notifications', 'notifications/channels': 'online/notifications', 'notifications/preferences': 'online/notifications', 'telegram/bot-commands': 'online/telegram', 'telegram/link-account': 'online/telegram', 'errors/retry': 'troubleshooting/errors', 'errors/offline': 'troubleshooting/offline', 'errors/not-found': 'troubleshooting/errors', 'faq/faq-general': 'faq', 'faq/faq-billing': 'faq?category=billing'
};
export default function Docs() {
  const { t, i18n } = useTranslation();
  const { user, roles } = useAuth();
  const { section, topic } = useParams();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const { data = EMPTY_HELP, isPending, error, refetch } = useHelpCenter(i18n.language);
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState('');
  const [openFaq, setOpenFaq] = useState<string[]>([]);
  const isFaq = section === 'faq';
  const currentSection = data.sections.find(s => s.slug === section);
  const article = data.articles.find(a => a.section === section && a.slug === topic);
  const headings = useMemo(() => parseHelp(article?.body).filter(b => b.type === 'h'), [article?.body]);
  const results = useMemo(() => searchHelp(data, q), [data, q]);
  const faqList = data.faqs.filter(f => (!category || f.category === category) && (!q || normalizeHelp(`${f.question} ${f.answer}`).includes(normalizeHelp(q))));
  const idx = data.articles.findIndex(a => a.id === article?.id);
  const previous = idx > 0 ? data.articles[idx - 1] : null, next = idx >= 0 ? data.articles[idx + 1] : null;
  const setQuery = (value: string) => setParams(p => { value ? p.set('q', value) : p.delete('q'); return p; }, { replace: true });
  useEffect(() => { document.title = `${article?.title || t('help.title')} — ZPool`; }, [article?.title, t]);
  useEffect(() => {
    if (isPending) return;
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      if (isFaq) setOpenFaq(v => [...new Set([...v, id])]);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    } else window.scrollTo(0, 0);
  }, [location.pathname, location.hash, isPending, isFaq]);
  useEffect(() => {
    if (!headings.length) return;
    const obs = new IntersectionObserver(entries => { for (const e of entries) if (e.isIntersecting) setActive(e.target.id); }, { rootMargin: '-80px 0px -55% 0px' });
    for (const h of headings) { const el = document.getElementById(h.id); if (el) obs.observe(el); }
    return () => obs.disconnect();
  }, [headings]);
  const legacy = section && topic ? OLD[`${section}/${topic}`] : undefined;
  if (legacy && legacy !== `${section}/${topic}`) return <Navigate replace to={`/docs/${legacy}`} />;
  const sidebar = <nav aria-label={t('help.contents')} className="space-y-5 p-5 text-sm">
    <Link to="/docs" onClick={() => setMenu(false)} className="flex gap-2 font-semibold text-primary"><BookOpen className="size-4" />{t('help.home')}</Link>
    {data.sections.map(s => <div key={s.slug}><Link to={`/docs/${s.slug}`} className="font-semibold block mb-2">{s.title}</Link><div className="border-s space-y-0.5 ps-3">{data.articles.filter(a => a.section === s.slug).map(a => <Link key={a.id} to={`/docs/${s.slug}/${a.slug}`} onClick={() => setMenu(false)} aria-current={a.id === article?.id ? 'page' : undefined} className={`block rounded-md px-2 py-1.5 ${a.id === article?.id ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>{a.title}</Link>)}</div></div>)}
    <Link to="/docs/faq" onClick={() => setMenu(false)} className="flex gap-2 font-semibold"><HelpCircle className="size-4" />{t('help.faq')}</Link>
  </nav>;
  const toc = <nav aria-label={t('help.onPage')} className="space-y-2 text-sm"><p className="font-semibold mb-3">{t('help.onPage')}</p>{headings.map(h => <a key={h.id} href={`#${h.id}`} aria-current={active === h.id ? 'location' : undefined} className={`block border-s-2 ps-3 py-1 ${active === h.id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-primary'}`}>{h.text}</a>)}</nav>;
  const search = <div className="relative"><Search className="absolute start-4 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" /><Input value={q} onChange={e => setQuery(e.target.value)} aria-label={t('help.searchLabel')} placeholder={t('help.search')} className="h-14 rounded-xl ps-12 pe-12 text-base bg-background shadow-sm" />{q && <Button variant="ghost" size="icon" aria-label={t('help.clear')} className="absolute end-2 top-2" onClick={() => setQuery('')}><X className="size-4" /></Button>}</div>;
  return <div className="min-h-screen bg-background">
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur"><div className="max-w-[1440px] mx-auto h-16 px-4 md:px-6 flex items-center gap-3">
      <Sheet open={menu} onOpenChange={setMenu}><SheetTrigger asChild><Button className="lg:hidden" variant="ghost" size="icon" aria-label={t('help.menu')}><Menu className="size-5" /></Button></SheetTrigger><SheetContent side={i18n.dir() === 'rtl' ? 'right' : 'left'} className="overflow-y-auto p-0"><SheetTitle className="p-5 pb-0">{t('help.contents')}</SheetTitle>{sidebar}</SheetContent></Sheet>
      <Link to="/docs" className="flex items-center gap-2 font-semibold"><BrandLogo size={32} /><span className="hidden sm:inline">ZPool <span className="text-muted-foreground font-normal">/ {t('help.title')}</span></span></Link>
      <div className="flex-1" /><div className="w-28 sm:w-32"><LanguageSwitcher /></div><Button variant="ghost" asChild className="hidden md:inline-flex"><Link to="/">{t('help.back')}</Link></Button><Button variant="outline" asChild className="hidden sm:inline-flex"><Link to={user ? '/app' : '/auth'}>{t('help.app')}</Link></Button>
    </div></header>
    <div className="max-w-[1440px] mx-auto flex">
      <aside className="hidden lg:block w-64 xl:w-72 shrink-0 border-e sticky top-16 self-start h-[calc(100vh-4rem)] overflow-y-auto">{sidebar}</aside>
      <main className="min-w-0 flex-1 px-5 md:px-10 py-8 md:py-12">
        {isPending ? <p role="status">{t('help.loading')}</p> : error ? <div role="alert" className="rounded-xl border p-6"><p>{t('help.error')}</p><Button onClick={() => refetch()} className="mt-4">{t('help.retry')}</Button></div> : <>
          {!section && !q && <div className="rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-background border p-6 md:p-10 mb-8"><Badge variant="outline" className="mb-5">{t('help.title')} · ZPool</Badge><h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">{t('help.welcome')}</h1><p className="text-muted-foreground leading-7 max-w-xl mb-7">{t('help.subtitle')}</p>{search}</div>}
          {(section || q) && <div className="mb-8">{search}</div>}
          {q && !isFaq ? <section><h1 className="text-2xl font-semibold mb-5">{t('help.results', { count: results.length })}</h1><div className="space-y-3">{results.map(r => <Link key={r.key} to={r.url} className="block border rounded-xl p-5 hover:border-primary/50 transition"><span className="text-xs text-primary">{r.faq ? t('help.faqShort') : r.section}</span><h2 className="font-semibold mt-1 mb-2"><HelpHighlight text={r.title} query={q} /></h2><p className="text-sm text-muted-foreground leading-6"><HelpHighlight text={helpExcerpt(r.text, q)} query={q} /></p></Link>)}</div>{!results.length && <p className="text-muted-foreground p-6 border rounded-xl">{t('help.none')}</p>}</section>
          : isFaq ? <section><h1 className="text-3xl font-bold mb-6">{t('help.faq')}</h1><div className="flex flex-wrap gap-2 mb-7">{['', ...new Set(data.faqs.map(f => f.category))].map(c => <Button key={c} size="sm" variant={category === c ? 'default' : 'outline'} onClick={() => setParams(p => { c ? p.set('category', c) : p.delete('category'); return p; })}>{c ? t(`help.categories.${c}`, c) : t('help.all')}</Button>)}</div><Accordion type="multiple" value={openFaq} onValueChange={setOpenFaq}>{faqList.map(f => <AccordionItem key={f.id} value={f.slug} id={f.slug} className="scroll-mt-24"><AccordionTrigger className="text-start gap-4"><HelpHighlight text={f.question} query={q} /></AccordionTrigger><AccordionContent><div className="mb-4"><HelpBody text={f.answer} /></div><Link to={`/docs/faq#${f.slug}`} aria-label={`${t('help.linkQuestion')}: ${f.question}`} className="text-xs text-primary">{t('help.linkQuestion')} ↗</Link></AccordionContent></AccordionItem>)}</Accordion>{!faqList.length && <p>{t('help.none')}</p>}</section>
          : article ? <article><nav className="flex flex-wrap gap-1.5 text-xs text-muted-foreground mb-6"><Link to="/docs">{t('help.home')}</Link><ChevronRight className="size-3 rtl:rotate-180" /><Link to={`/docs/${section}`}>{currentSection?.title}</Link></nav>{article.audience === 'super_admin' && <Badge variant="outline" className="mb-4">{t('help.adminOnly')}</Badge>}<h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-4">{article.title}</h1><p className="text-lg text-muted-foreground leading-7 mb-4">{article.summary}</p><p className="text-xs text-muted-foreground mb-7">{t('help.updated')}: {appDate(article.updated_at, i18n.language)}</p><details className="xl:hidden rounded-xl border p-4 mb-7"><summary className="font-medium cursor-pointer">{t('help.onPage')}</summary><div className="mt-3">{toc}</div></details><HelpBody text={article.body} /><div className="grid sm:grid-cols-2 gap-3 mt-10">{[previous, next].map((a, i) => a && <Link key={a.id} to={`/docs/${a.section}/${a.slug}`} className="border rounded-xl p-4 hover:bg-muted"><span className="flex items-center gap-2 text-xs text-muted-foreground mb-2">{i === 0 ? <ArrowLeft className="size-3 rtl:rotate-180" /> : <ArrowRight className="size-3 rtl:rotate-180" />}{t(i === 0 ? 'help.previous' : 'help.next')}</span>{a.title}</Link>)}</div><h2 className="font-semibold mt-8 mb-3">{t('help.related')}</h2><div className="flex flex-wrap gap-2">{data.articles.filter(a => a.section === section && a.id !== article.id).slice(0, 5).map(a => <Link key={a.id} to={`/docs/${section}/${a.slug}`} className="text-sm text-primary border rounded-lg px-3 py-2">{a.title}</Link>)}</div></article>
          : !section || (currentSection && !topic) ? <section><h1 className="text-2xl font-bold mb-2">{currentSection?.title || t('help.browse')}</h1>{currentSection && <p className="text-muted-foreground mb-7">{currentSection.description}</p>}<div className="grid sm:grid-cols-2 gap-4">{currentSection ? data.articles.filter(a => a.section === section).map(a => <Link key={a.id} to={`/docs/${section}/${a.slug}`} className="rounded-xl border p-5 hover:border-primary/50"><h2 className="font-semibold mb-2">{a.title}</h2><p className="text-sm text-muted-foreground leading-6">{a.summary}</p></Link>) : data.sections.map(s => <Link key={s.slug} to={`/docs/${s.slug}`} className="group rounded-xl border p-5 hover:border-primary/50 hover:bg-primary/[0.02] transition"><div className="flex justify-between mb-4"><BookOpen className="size-5 text-primary" /><ArrowRight className="size-4 text-muted-foreground rtl:rotate-180 group-hover:text-primary" /></div><h2 className="font-semibold mb-2">{s.title}</h2><p className="text-sm text-muted-foreground leading-6 mb-3">{s.description}</p><span className="text-xs text-primary">{t('help.topics', { count: data.articles.filter(a => a.section === s.slug).length })}</span></Link>)}</div>{!currentSection && <div className="mt-10"><h2 className="text-xl font-semibold mb-4">{t('help.popular')}</h2>{data.faqs.slice(0, 4).map(f => <Link key={f.id} to={`/docs/faq#${f.slug}`} className="flex gap-3 py-4 border-b text-sm"><HelpCircle className="size-4 text-primary shrink-0" />{f.question}</Link>)}<Button asChild variant="outline" className="mt-5"><Link to="/docs/faq">{t('help.faq')}</Link></Button></div>}</section>
          : <div className="border rounded-xl p-6"><h1>{t('help.notFound')}</h1><Link to="/docs" className="text-primary block mt-4">{t('help.home')}</Link></div>}
        </>}
        <div className="rounded-xl border bg-muted/30 p-5 mt-12"><h2 className="font-semibold flex items-center gap-2 mb-3"><LifeBuoy className="size-4 text-primary" />{t('help.needHelp')}</h2><div className="flex flex-wrap gap-4 text-sm text-primary"><Link to="/contact">{t('help.contact')}</Link>{user && <Link to={roles.includes('super_admin') ? '/admin/support' : '/app/support'}>{t('help.support')}</Link>}{roles.includes('super_admin') && <Link to="/admin/help">{t('help.admin')}</Link>}</div></div>
      </main>
      {article && !q && <aside className="hidden xl:block w-56 shrink-0 pe-6 pt-12 sticky top-16 self-start">{toc}</aside>}
    </div>
    <HelpAssistant topic={article?.title} />
  </div>;
}
