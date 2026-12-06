import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/AuthContext";
import { callTenantBilling, type BillingOverview } from "@/lib/billing";

export function usePlanBilling(tenantIdOverride?: string) {
  const { tenant, roles } = useAuth();
  const tenantId = tenantIdOverride ?? tenant?.id;
  const canLoad = !!tenantId && (!roles.includes("customer") || !!tenantIdOverride);

  return useQuery<BillingOverview>({
    queryKey: ["tenant-billing", tenantId],
    enabled: canLoad,
    queryFn: () => callTenantBilling<BillingOverview>({ action: "overview", tenant_id: tenantId }),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}
