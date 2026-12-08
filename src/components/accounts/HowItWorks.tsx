import { useTranslation } from 'react-i18next';
import { HelpCircle } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';

export function HowItWorks({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const { t } = useTranslation();
  return <Collapsible defaultOpen={defaultOpen} className="rounded-lg border bg-muted/30">
    <CollapsibleTrigger asChild><Button variant="ghost" className="w-full justify-start gap-2"><HelpCircle className="h-4 w-4 text-primary" />{t('moneyAccounts.howTitle')}</Button></CollapsibleTrigger>
    <CollapsibleContent><ol className="list-decimal space-y-2 ps-10 pe-4 pb-4 text-sm text-muted-foreground">{[1,2,3,4,5,6].map(n => <li key={n}>{t(`moneyAccounts.how${n}`)}</li>)}</ol></CollapsibleContent>
  </Collapsible>;
}
