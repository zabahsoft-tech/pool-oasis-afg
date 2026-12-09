import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Wallet, ArrowDownLeft, ArrowUpRight, HandCoins } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CashExplanation } from './CashExplanation';
import { todayIso, useCashSummary } from '@/lib/partners/cashLedger';

export function CashOnHandCard() {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const day = todayIso(); const q = useCashSummary(day, day);
  const money = (n: number) => <bdi>{Number(n ?? 0).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  return <Card><CardContent className="p-5" dir={i18n.dir()}>
    {q.isPending ? <Skeleton className="h-20" /> : q.isError ? <p role="alert" className="text-sm text-destructive">{tr('failed')}</p> : <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3"><span className="rounded-md bg-primary/10 p-2 text-primary"><Wallet className="h-6 w-6" /></span>
        <div><p className="text-sm text-muted-foreground">{tr('cashOnHand')}</p><p className="text-2xl font-bold">{money(q.data.cash_on_hand)}</p><p className="text-xs text-muted-foreground">{tr('allAccountsTotal')}: {money(q.data.all_accounts)}</p>{Number(q.data.pos_drawer ?? 0) !== 0 && <p className="text-xs text-muted-foreground">{tr('posDrawer')}: {money(Number(q.data.pos_drawer ?? 0))}</p>}</div></div>
      <div className="space-y-2"><p className="text-xs text-muted-foreground">{t("financeClarity.todayScope")}</p><div className="flex flex-wrap gap-5 text-sm" aria-label={t("financeClarity.todayScope")}>
        <span className="flex items-center gap-1"><ArrowDownLeft className="h-4 w-4 text-primary" />{tr('todayIn')}: {money(q.data.income)}</span>
        <span className="flex items-center gap-1"><ArrowUpRight className="h-4 w-4 text-destructive" />{tr('todayExpenses')}: {money(q.data.expenses)}</span>
        <span className="flex items-center gap-1"><HandCoins className="h-4 w-4 text-muted-foreground" />{tr('todayWithdrawals')}: {money(q.data.withdrawals)}</span>
      </div></div>
      <Link to="/app/money-accounts#ledger" className="text-sm font-medium text-primary hover:underline">{tr('viewRecord')}</Link>
    </div>}
    {q.data && <CashExplanation />}
  </CardContent></Card>;
}
