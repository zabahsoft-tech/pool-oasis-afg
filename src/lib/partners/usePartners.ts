import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import type { PartnerOverview } from './model';
export function usePartners() {
  const { tenant, canManageAccounting }=useAuth();
  const cache=useQueryClient();
  const overview=useQuery({queryKey:['partners',tenant?.id],enabled:!!tenant&&canManageAccounting,refetchInterval:30000,refetchOnWindowFocus:true,queryFn:async()=>{
    const {data,error}=await supabase.rpc('partner_overview'); if(error) throw error; return data as unknown as PartnerOverview;
  }});
  const refresh=()=>cache.invalidateQueries({queryKey:['partners']});
  const readOnly=overview.data?.read_only ?? true;
  return {overview,refresh,readOnly,tenant};
}
