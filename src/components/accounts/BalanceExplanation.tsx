import { useTranslation } from 'react-i18next';
import { ledgerBreakdown } from '@/lib/partners/explain';
import type { Ledger } from '@/lib/partners/cashLedger';

export function BalanceExplanation({ ledger, compact = false }: { ledger: Ledger; compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const tr = (key: string) => t(`financeClarity.${key}`);
  const money = (n: number) => <bdi>{Number(n).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  return <section className="space-y-3 border-y py-4" dir={i18n.dir()}>
    <h2 className="font-semibold">{tr('cashTitle')}</h2>
    <dl className={compact ? 'space-y-2 text-sm' : 'grid gap-x-8 gap-y-3 md:grid-cols-2 text-sm'}>
      <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{tr('opening')}</dt><dd>{money(ledger.opening)}</dd></div>
      {ledgerBreakdown(ledger.by_kind ?? {}).map(row => <div key={row.key} className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{tr(row.key)}</dt><dd className={row.amount < 0 ? 'text-destructive' : 'text-primary'}><bdi>{row.amount > 0 ? '+' : ''}{Number(row.amount).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi></dd></div>)}
      <div className="flex flex-wrap justify-between gap-2 border-t pt-2 font-semibold"><dt>{tr(compact ? 'currentCash' : 'closing')}</dt><dd>{money(ledger.closing)}</dd></div>
    </dl>
    <p className="text-xs text-muted-foreground leading-relaxed">{tr(compact ? 'cashOnly' : 'periodHint')}</p>
  </section>;
}