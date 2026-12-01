import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useOnboardingStatus(tenantId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["onboarding", tenantId],
    enabled: !!tenantId && enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("tenants")
        .select("onboarding_completed_at, onboarding_step")
        .eq("id", tenantId)
        .maybeSingle();
      return { completed: !!data?.onboarding_completed_at, step: (data?.onboarding_step ?? 0) as number };
    },
  });
}
