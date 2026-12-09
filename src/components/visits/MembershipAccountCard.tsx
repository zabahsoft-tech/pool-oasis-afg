import { appDate } from '@/lib/dates/calendar';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, TicketCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AccountMembership } from '@/lib/visits/account';

export function MembershipAccountCard({ membership }: { membership: AccountMembership }) {
  const { t, i18n } = useTranslation();
  const date = (value: string | null) => value ? appDate(new Date(value), i18n.language) : '—';
  const entries = (value: number | null) => value == null ? t('entranceFlow.unlimited') : value;
  return <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-3 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <BadgeCheck className="h-4 w-4 text-primary" />
        <div><p className="text-xs text-muted-foreground">{t('memberships.title')}</p><p className="font-semibold">{membership.package_name ?? t('entranceFlow.included')}</p></div>
      </div>
      <Badge variant="secondary">{t(`memberships.status.${membership.status}`)}</Badge>
    </div>
    <p className="text-xs text-muted-foreground">{t('entranceFlow.included')}</p>
    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
      <div><span className="text-muted-foreground">{t('entranceFlow.validFrom')}</span><bdi className="block font-medium">{date(membership.starts_at)}</bdi></div>
      <div><span className="text-muted-foreground">{t('entranceFlow.validUntil')}</span><bdi className="block font-medium">{date(membership.expires_at)}</bdi></div>
      <div><span className="text-muted-foreground">{t('entranceFlow.entriesUsed')}</span><bdi className="block font-medium">{membership.entries_used}{membership.entries_total != null ? ` / ${membership.entries_total}` : ''}</bdi></div>
      <div><span className="text-muted-foreground">{t('entranceFlow.entriesRemaining')}</span><bdi className="block font-medium">{entries(membership.entries_remaining)}</bdi></div>
    </div>
    <div className="flex items-center justify-between gap-3 border-t pt-2 text-xs">
      <span className="flex items-center gap-1.5 text-muted-foreground"><TicketCheck className="h-3.5 w-3.5" />{t('entranceFlow.membershipPaid')}</span>
      <bdi className="font-semibold">{membership.price_paid} ؋{membership.discount_percent ? ` · ${membership.discount_percent}% ${t('pos.discount')}` : ''}</bdi>
    </div>
  </div>;
}
