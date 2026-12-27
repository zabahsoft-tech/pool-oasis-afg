import { AssistantChatReview } from '@/components/docs/AssistantChatReview';
import { HelpAssistantSettings } from '@/components/docs/HelpAssistantSettings';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useHelpAdmin } from '@/lib/help/api';
import { helpSlug, helpTranslations, HELP_LANGS, translationMissing, translationNeedsReview, type HelpLang, type HelpTranslations } from '@/lib/help/model';
import { normalizeHelp } from '@/lib/help/search';
import { HelpBody } from '@/components/docs/HelpBody';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BookOpen, Plus, Save, Eye, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

type Kind = 'section' | 'article' | 'faq';
const tableFor = { section: 'help_sections', article: 'help_articles', faq: 'help_faqs' } as const;
export default function HelpEditor() {
  const { t, i18n } = useTranslation();
  const query = useHelpAdmin();
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind>('article');
  const [row, setRow] = useState<any>(null);
  const [lang, setLang] = useState<HelpLang>('en');
  const [dirty, setDirty] = useState(false);
  const [filter, setFilter] = useState('');
  const [pendingRow, setPendingRow] = useState<{ kind: Kind; row: any } | null>(null);
  const [confirm, setConfirm] = useState<'delete' | 'discard' | null>(null);
  const [createKind, setCreateKind] = useState<Kind | null>(null);
  const [newSlug, setNewSlug] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newSection, setNewSection] = useState('');
  const data = query.data;
  const tr = (row?.draft || {}) as HelpTranslations;
  const current = tr[lang] || {};
  const missing = row && kind !== 'section' ? translationMissing(tr, kind) : [];
  const review = translationNeedsReview(tr, row?.published || null, lang);
  const choose = (k: Kind, r: any) => {
    if (dirty) { setPendingRow({ kind: k, row: r }); return; }
    setKind(k); setRow(r ? structuredClone(r) : null); setDirty(false);
  };
  const edit = (key: string, value: any) => { setRow((r: any) => ({ ...r, [key]: value })); setDirty(true); };
  const editText = (key: string, value: string) => edit('draft', { ...tr, [lang]: { ...current, [key]: value } });
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const mutation = useMutation({ mutationFn: async (action: string) => {
    if (action === 'create') {
      helpSlug.parse(newSlug);
      if (!newTitle.trim()) throw new Error('help_invalid');
      const values: any = { slug: newSlug, position: 999, audience: 'public' };
      if (createKind === 'section') Object.assign(values, { title: { [lang]: newTitle }, description: {}, is_published: false });
      else {
        values.draft = { [lang]: createKind === 'faq' ? { question: newTitle, answer: '' } : { title: newTitle, summary: '', body: '' } };
        if (createKind === 'article') { if (!newSection) throw new Error('help_invalid'); values.section_id = newSection; }
        else values.category = 'general';
      }
      const { data: made, error } = await supabase.from(tableFor[createKind!]).insert(values).select().single();
      if (error) throw error;
      setKind(createKind!); setRow(made); setDirty(false); setCreateKind(null); return;
    }
    if (!row) return;
    if (action === 'delete') {
      const { error } = await supabase.from(tableFor[kind]).delete().eq('id', row.id); if (error) throw error;
      setRow(null); setDirty(false); return;
    }
    if (action === 'discard') {
      const { error } = await supabase.rpc('help_publish', { _kind: kind, _id: row.id, _action: 'discard' }); if (error) throw error;
    } else {
      helpSlug.parse(row.slug);
      if (!Number.isInteger(Number(row.position))) throw new Error('help_invalid');
      if (kind !== 'section') helpTranslations.parse(tr);
      const values: any = { slug: row.slug, position: Number(row.position), audience: row.audience };
      if (kind === 'section') Object.assign(values, { title: row.title, description: row.description, is_published: row.is_published, icon: row.icon });
      else Object.assign(values, { draft: tr, ...(kind === 'article' ? { section_id: row.section_id } : { category: row.category }) });
      if (action === 'publish' && missing.length) throw new Error('help_invalid');
      const { error } = await supabase.from(tableFor[kind]).update(values).eq('id', row.id); if (error) throw error;
      if (action === 'publish' || action === 'unpublish') {
        const { error } = await supabase.rpc('help_publish', { _kind: kind, _id: row.id, _action: action }); if (error) throw error;
      }
    }
    const { data: saved, error } = await supabase.from(tableFor[kind]).select('*').eq('id', row.id).single(); if (error) throw error;
    setRow(saved); setDirty(false);
  }, onSuccess: async (_data, action) => {
    if (['publish', 'unpublish', 'delete', 'discard'].includes(action) || kind === 'section') {
      const { error } = await supabase.functions.invoke('help-index', { body: {} });
      if (error) toast.error(t('helpAI.refreshFailed'));
      qc.invalidateQueries({ queryKey: ['help-assistant-status'] });
    }
    setConfirm(null); toast.success(t('help.done'));
    await Promise.all([qc.invalidateQueries({ queryKey: ['help-admin'] }), qc.invalidateQueries({ queryKey: ['help-center'] })]);
  }, onError: (e: any) => toast.error(t(e.name === 'ZodError' || /help_invalid|help_empty/.test(e.message || '') ? 'help.invalid' : 'help.failed')) });
  const name = (r: any, k: Kind) => k === 'section' ? (r.title?.[i18n.language] || r.title?.en || r.slug) : (r.draft?.[i18n.language]?.[k === 'faq' ? 'question' : 'title'] || r.draft?.en?.[k === 'faq' ? 'question' : 'title'] || r.slug);
  const options = kind === 'section' ? data?.sections : kind === 'article' ? data?.articles : data?.faqs;
  const textField = (key: string, label: string, multiline = false) => <div className="space-y-2"><Label htmlFor={`help-${key}`}>{t(label)}</Label>{multiline ? <Textarea id={`help-${key}`} value={(current as any)[key] || ''} onChange={e => editText(key, e.target.value)} className="min-h-[380px] leading-7" dir={lang === 'en' ? 'ltr' : 'rtl'} /> : <Input id={`help-${key}`} value={(current as any)[key] || ''} onChange={e => editText(key, e.target.value)} dir={lang === 'en' ? 'ltr' : 'rtl'} />}</div>;
  return <div className="space-y-7">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-bold flex items-center gap-2"><BookOpen className="text-primary size-6" />{t('help.admin')}</h1><p className="text-muted-foreground text-sm mt-2">{t('help.manageSubtitle')}</p></div><Button asChild variant="outline"><Link to="/docs"><Eye className="size-4 me-2" />{t('help.home')}</Link></Button></div>
    <HelpAssistantSettings />
    <AssistantChatReview />
    {query.isPending ? <p role="status">{t('help.loading')}</p> : query.error ? <div role="alert"><p>{t('help.error')}</p><Button onClick={() => query.refetch()}>{t('help.retry')}</Button></div> : <div className="grid xl:grid-cols-[280px_minmax(0,1fr)] gap-6">
      <aside className="border rounded-xl p-4 space-y-4 self-start xl:sticky xl:top-5">
        <Tabs value={kind} onValueChange={v => choose(v as Kind, null)}><TabsList className="w-full"><TabsTrigger value="section">{t('help.section')}</TabsTrigger><TabsTrigger value="article">{t('help.article')}</TabsTrigger><TabsTrigger value="faq">{t('help.question')}</TabsTrigger></TabsList></Tabs>
        <Input value={filter} onChange={e => setFilter(e.target.value)} placeholder={t('help.filter')} aria-label={t('help.filter')} />
        <Button variant="outline" className="w-full" disabled={dirty} onClick={() => { setCreateKind(kind); setNewSlug(''); setNewTitle(''); setNewSection(data?.sections[0]?.id || ''); }}><Plus className="size-4 me-2" />{t(kind === 'section' ? 'help.newSection' : kind === 'article' ? 'help.newArticle' : 'help.newFaq')}</Button>
        <div className="max-h-[550px] overflow-y-auto space-y-1">{options?.filter(r => normalizeHelp(`${name(r, kind)} ${r.slug}`).includes(normalizeHelp(filter))).map(r => <button key={r.id} className={`w-full text-start rounded-lg px-3 py-2 text-sm ${row?.id === r.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'}`} onClick={() => choose(kind, r)}><span className="block font-medium">{name(r, kind)}</span><span className="text-[11px] text-muted-foreground">{kind === 'section' ? (r as any).is_published ? t('help.published') : t('help.draft') : (r as any).published ? t('help.published') : t('help.draft')} · <bdi>{r.slug}</bdi></span></button>)}</div>
      </aside>
      {!row ? <div className="border border-dashed rounded-xl p-10 text-muted-foreground">{t('help.select')}</div> : <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{kind === 'section' ? row.is_published ? t('help.published') : t('help.draft') : row.published ? t('help.published') : t('help.draft')}</Badge>{dirty && <Badge variant="secondary">{t('help.unsaved')}</Badge>}{missing.map(l => <Badge variant="outline" key={l}>{t('help.missing')}: <bdi>{l}</bdi></Badge>)}</div>
        <div className="grid md:grid-cols-3 gap-4 border rounded-xl p-5">
          <div className="space-y-2"><Label htmlFor="help-slug">{t('help.slug')}</Label><Input id="help-slug" dir="ltr" value={row.slug} onChange={e => edit('slug', e.target.value)} maxLength={63} /></div>
          <div className="space-y-2"><Label>{t('help.audience')}</Label><Select value={row.audience} onValueChange={v => edit('audience', v)}><SelectTrigger aria-label={t('help.audience')}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="public">{t('help.public')}</SelectItem><SelectItem value="super_admin">{t('help.private')}</SelectItem></SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor="help-position">{t('help.position')}</Label><Input type="number" id="help-position" value={row.position} onChange={e => edit('position', e.target.value)} /></div>
          {kind === 'article' && <div className="space-y-2"><Label>{t('help.section')}</Label><Select value={row.section_id} onValueChange={v => edit('section_id', v)}><SelectTrigger aria-label={t('help.section')}><SelectValue /></SelectTrigger><SelectContent>{data?.sections.map(s => <SelectItem key={s.id} value={s.id}>{name(s, 'section')}</SelectItem>)}</SelectContent></Select></div>}
          {kind === 'faq' && <div className="space-y-2"><Label htmlFor="help-category">{t('help.category')}</Label><Input id="help-category" dir="ltr" value={row.category} onChange={e => edit('category', e.target.value)} /></div>}
          {kind === 'section' && <div className="flex items-center gap-3"><Switch id="help-shown" checked={row.is_published} onCheckedChange={v => edit('is_published', v)} /><Label htmlFor="help-shown">{t('help.shown')}</Label></div>}
        </div>
        <Tabs value={lang} onValueChange={v => setLang(v as HelpLang)}><TabsList><TabsTrigger value="en">English</TabsTrigger><TabsTrigger value="fa-AF">دری</TabsTrigger><TabsTrigger value="ps">پښتو</TabsTrigger></TabsList></Tabs>
        {review && <p className="text-sm text-primary">{t('help.reviewTranslation')}</p>}
        {kind === 'section' ? <div className="border rounded-xl p-5 space-y-4"><Label htmlFor="section-title">{t('help.titleField')}</Label><Input id="section-title" dir={lang === 'en' ? 'ltr' : 'rtl'} value={row.title?.[lang] || ''} onChange={e => edit('title', { ...row.title, [lang]: e.target.value })} /><Label htmlFor="section-desc">{t('help.summary')}</Label><Textarea id="section-desc" dir={lang === 'en' ? 'ltr' : 'rtl'} value={row.description?.[lang] || ''} onChange={e => edit('description', { ...row.description, [lang]: e.target.value })} /></div>
        : <div className="grid 2xl:grid-cols-2 gap-5"><div className="border rounded-xl p-5 space-y-5">{textField(kind === 'faq' ? 'question' : 'title', kind === 'faq' ? 'help.questionField' : 'help.titleField')}{kind === 'article' && textField('summary', 'help.summary')}{textField(kind === 'faq' ? 'answer' : 'body', kind === 'faq' ? 'help.answer' : 'help.body', true)}<p className="text-xs text-muted-foreground leading-6">{t('help.editorHint')}</p></div><div className="border rounded-xl p-5 overflow-hidden"><h2 className="text-xs uppercase tracking-wide text-muted-foreground mb-5">{t('help.preview')}</h2><div dir={lang === 'en' ? 'ltr' : 'rtl'}><h3 className="text-2xl font-bold mb-3">{kind === 'faq' ? current.question : current.title}</h3>{kind === 'article' && <p className="text-muted-foreground mb-4">{current.summary}</p>}<HelpBody text={(kind === 'faq' ? current.answer : current.body) || ''} /></div></div></div>}
        <div className="flex flex-wrap gap-2 border-t pt-5"><Button disabled={mutation.isPending} onClick={() => mutation.mutate('save')}><Save className="size-4 me-2" />{t(kind === 'section' ? 'help.saveSection' : 'help.save')}</Button>{kind !== 'section' && <><Button variant="outline" disabled={mutation.isPending || !!missing.length} onClick={() => mutation.mutate('publish')}>{t('help.publish')}</Button><Button variant="outline" disabled={mutation.isPending || !row.published} onClick={() => mutation.mutate('unpublish')}>{t('help.unpublish')}</Button><Button variant="ghost" disabled={mutation.isPending} onClick={() => setConfirm('discard')}>{t('help.discard')}</Button></>}<Button variant="destructive" disabled={mutation.isPending} onClick={() => setConfirm('delete')}><Trash2 className="size-4 me-2" />{t('help.delete')}</Button></div>{missing.length > 0 && <p className="text-sm text-muted-foreground">{t('help.translationNote')}</p>}
      </div>}
    </div>}
    <Dialog open={!!createKind} onOpenChange={v => !v && setCreateKind(null)}><DialogContent><DialogHeader><DialogTitle>{t(createKind === 'section' ? 'help.newSection' : createKind === 'article' ? 'help.newArticle' : 'help.newFaq')}</DialogTitle></DialogHeader><Label htmlFor="new-title">{t('help.titleField')}</Label><Input id="new-title" value={newTitle} onChange={e => setNewTitle(e.target.value)} /><Label htmlFor="new-slug">{t('help.slug')}</Label><Input id="new-slug" dir="ltr" value={newSlug} onChange={e => setNewSlug(e.target.value)} />{createKind === 'article' && <Select value={newSection} onValueChange={setNewSection}><SelectTrigger aria-label={t('help.section')}><SelectValue /></SelectTrigger><SelectContent>{data?.sections.map(s => <SelectItem key={s.id} value={s.id}>{name(s, 'section')}</SelectItem>)}</SelectContent></Select>}<Button disabled={mutation.isPending || !newTitle || !newSlug} onClick={() => mutation.mutate('create')}>{t('help.create')}</Button></DialogContent></Dialog>
    <AlertDialog open={!!confirm} onOpenChange={v => !v && setConfirm(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t(confirm === 'delete' ? 'help.confirmDelete' : 'help.copyPublished')}</AlertDialogTitle><AlertDialogDescription>{t(confirm === 'delete' ? 'help.deleteNote' : 'help.leaveNote')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('help.cancel')}</AlertDialogCancel><AlertDialogAction disabled={mutation.isPending} onClick={() => mutation.mutate(confirm!)}>{t(confirm === 'delete' ? 'help.delete' : 'help.discard')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={!!pendingRow} onOpenChange={v => !v && setPendingRow(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t('help.leaveTitle')}</AlertDialogTitle><AlertDialogDescription>{t('help.leaveNote')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('help.keep')}</AlertDialogCancel><AlertDialogAction onClick={() => { setKind(pendingRow!.kind); setRow(pendingRow!.row ? structuredClone(pendingRow!.row) : null); setDirty(false); setPendingRow(null); }}>{t('help.discard')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
