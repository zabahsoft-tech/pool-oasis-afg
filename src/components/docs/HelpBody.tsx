import { parseHelp } from '@/lib/help/model';
import { helpMatches } from '@/lib/help/search';
import { Info, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
export function HelpHighlight({ text, query }: { text: string; query: string }) {
  const matches = helpMatches(text, query);
  let at = 0;
  const parts = matches.flatMap(([start, end], i) => { const p = [<span key={`t${i}`}>{text.slice(at, start)}</span>, <mark key={`m${i}`} className="rounded bg-primary/15 text-primary px-0.5">{text.slice(start, end)}</mark>]; at = end; return p; });
  return <>{parts}{text.slice(at)}</>;
}
export function HelpBody({ text }: { text: string }) {
  const { t } = useTranslation();
  return <div className="space-y-4 leading-7 text-foreground/85 break-words" data-testid="help-body">
    {parseHelp(text).map(b => b.type === 'h' ? <h2 key={b.id} id={b.id} className="scroll-mt-24 pt-5 pb-2 border-b text-xl font-semibold text-foreground"><a href={`#${b.id}`} aria-label={`${t('help.linkHeading')}: ${b.text}`}>{b.text}</a></h2>
      : b.type === 'ol' ? <ol key={b.id} className="list-decimal ps-6 space-y-2 marker:text-primary marker:font-semibold">{b.items!.map((v, i) => <li key={i} className="ps-1">{v}</li>)}</ol>
      : b.type === 'ul' ? <ul key={b.id} className="list-disc ps-6 space-y-2 marker:text-primary">{b.items!.map((v, i) => <li key={i}>{v}</li>)}</ul>
      : b.type === 'warn' || b.type === 'note' ? <div key={b.id} className="flex gap-3 rounded-xl border bg-muted/40 p-4 text-sm">{b.type === 'warn' ? <AlertTriangle className="size-5 shrink-0 text-destructive mt-1" /> : <Info className="size-5 shrink-0 text-primary mt-1" />}<p><strong className="block text-foreground">{t(b.type === 'warn' ? 'help.important' : 'help.tip')}</strong>{b.text}</p></div>
      : <p key={b.id}>{b.text}</p>)}
  </div>;
}
