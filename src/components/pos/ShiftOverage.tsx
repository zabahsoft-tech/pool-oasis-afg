import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { localizedError } from '@/lib/feedback';
import { canApproveOverage, overageHeld, overagePending, type OverageShift } from '@/lib/pos/shiftOverage';
import { Button } from '@/components/ui/button';

export function ShiftOverage({ shift, onChanged }: { shift: OverageShift & { id: string }; onChanged: () => void }) {
  const { t, i18n } = useTranslation(); const qc = useQueryClient(); const { user, roles } = useAuth();
  const approve = useMutation({
    retry: false,
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)('approve_shift_overage', { _session_id: shift.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t('shifts.overageApprovedToast'));
      for (const key of ['shift-review', 'shift-history', 'cashbox', 'reports', 'pnl']) qc.invalidateQueries({ queryKey: [key] });
      onChanged();
    },
    onError: (e: unknown) => toast.error(localizedError(e)),
  });
  const held = overageHeld(shift);
  if (shift.status !== 'closed' || !held) return null;
  const pending = overagePending(shift);
  const allowed = canApproveOverage(shift, user?.id, roles.includes('tenant_admin'));
  return <div role="status" className={`rounded-lg border p-3 text-sm space-y-2 ${pending ? 'border-destructive/40 bg-destructive/5' : 'bg-muted/20'}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="font-medium">{t(pending ? 'shifts.overageHeld' : 'shifts.overageApproved')}: <bdi>{held.toLocaleString(i18n.language)} ؋</bdi></p>
      {pending && <Button size="sm" disabled={!allowed || approve.isPending} onClick={() => approve.mutate()}><ShieldCheck className="h-4 w-4" />{t('shifts.approveOverage')}</Button>}
    </div>
    {pending && <p className="text-muted-foreground">{t(allowed ? 'shifts.overageHint' : 'shifts.overageOther')}</p>}
  </div>;
}
