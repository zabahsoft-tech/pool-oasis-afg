import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";

export type FeatureKey =
  | "pos" | "lockers" | "sessions" | "keys_management"
  | "insights" | "attendance_forecast" | "cohort_retention"
  | "customer_portal" | "announcements" | "notifications"
  | "accounting" | "multi_staff" | "audit_export";

type FeatureMap = Partial<Record<FeatureKey, boolean>>;

export function useFeatures() {
  const { tenant, roles } = useAuth();
  const tenantId = tenant?.id;
  const isSuper = roles.includes("super_admin");
  return useQuery<FeatureMap>({
    queryKey: ["plan-features", tenantId],
    enabled: !!tenantId || isSuper,
    queryFn: async () => {
      if (!tenantId) return {};
      const { data: t } = await supabase
        .from("tenants").select("plan_id").eq("id", tenantId).maybeSingle();
      if (!t?.plan_id) return {};
      const { data: p } = await supabase
        .from("plans").select("features").eq("id", t.plan_id).maybeSingle();
      return ((p?.features as FeatureMap) ?? {});
    },
    staleTime: 60_000,
  });
}

export function useFeature(key: FeatureKey): { enabled: boolean; loading: boolean } {
  const { data, isLoading } = useFeatures();
  // Default-true: if features map missing, don't block (graceful upgrade).
  const enabled = data ? data[key] !== false : true;
  return { enabled, loading: isLoading };
}
