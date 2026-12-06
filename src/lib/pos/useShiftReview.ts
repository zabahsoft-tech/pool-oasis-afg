import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { readAllPaymentRows } from '@/lib/payments/paymentView';
import { summarizeShift } from './shiftReview';
export function useShiftReview(id: string | null) {
  const { tenant } = useAuth();
  return useQuery({
    queryKey: ['shift-review', tenant?.id, id], enabled: !!id && !!tenant,
    refetchOnMount: 'always', staleTime: 0,
    queryFn: async () => {
      if (!id || !tenant) throw new Error('session_not_found');
      const { data: shift, error } = await supabase.from('cashbox_sessions').select('*').eq('id', id).eq('tenant_id', tenant.id).single();
      if (error) throw error;
      const [sales, expenses, items] = await Promise.all([
        readAllPaymentRows((start, end) => supabase.from('sales').select('id, total, subtotal, discount, payment_method, status, created_at, customers(full_name), cashbox_sessions(status), sale_items(kind, memberships(entries_used)), visit_charges(id), locker_rentals(id)').eq('tenant_id', tenant.id).eq('cashbox_session_id', id).order('created_at', {ascending:false}).order('id').range(start,end)),
        readAllPaymentRows((start,end) => supabase.from('expenses').select('id, amount, payment_method, vendor, note, paid_at').eq('tenant_id', tenant.id).eq('cashbox_session_id', id).order('id').range(start,end)),
        readAllPaymentRows((start,end) => supabase.from('sale_items').select('id, sale_id, kind, qty, line_total, product_id, package_id, products(name), packages(name), sales!inner(cashbox_session_id)').eq('tenant_id', tenant.id).eq('sales.cashbox_session_id', id).order('id').range(start,end)),
      ]);
      return { shift, sales, expenses, summary: summarizeShift(shift.opening_float, sales, expenses, items) };
    },
  });
}
