import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type MaintenanceStatus = {
  maintenance_on: boolean;
  title: string | null;
  message: string | null;
  eta: string | null;
  tenant_ids: string[];
  allow_customer_portal: boolean;
  updated_at: string | null;
  applies_to_me: boolean;
  is_super_admin: boolean;
};

export function useMaintenance() {
  return useQuery<MaintenanceStatus>({
    queryKey: ["maintenance"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("get_maintenance_status");
      if (error) throw error;
      return data as MaintenanceStatus;
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
    retry: 0,
  });
}

export function useRefreshMaintenance() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["maintenance"] });
}
