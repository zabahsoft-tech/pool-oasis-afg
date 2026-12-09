import { useTranslation } from 'react-i18next';
import { useLedger } from '@/lib/partners/cashLedger';
import { BalanceExplanation } from './BalanceExplanation';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export function CashExplanation() {
  const { t } = useTranslation();
  const q = useLedger(null, '', '', 'all', 0);
  if (q.isPending) return <Skeleton className="h-24" />;
  if (q.isError) return <div role="alert" className="flex flex-wrap items-center gap-3"><p>{t('moneyAccounts.failed')}</p><Button variant="outline" onClick={() => q.refetch()}>{t('financeClarity.retry')}</Button></div>;
  return <div className="space-y-2"><BalanceExplanation ledger={q.data} compact /><p className="text-xs text-muted-foreground">{t('financeClarity.cashHint')}</p></div>;
}