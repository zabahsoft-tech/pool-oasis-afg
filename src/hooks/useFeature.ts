import { usePlanBilling } from "@/hooks/usePlanBilling";

export type FeatureKey =
  | "pos" | "lockers" | "sessions" | "keys_management"
  | "insights" | "attendance_forecast" | "cohort_retention"
  | "customer_portal" | "announcements" | "notifications"
  | "accounting" | "multi_staff" | "audit_export";

type FeatureMap = Partial<Record<FeatureKey, boolean>>;

export function useFeatures() {
  const query = usePlanBilling();
  return {
    ...query,
    data: query.data?.features as FeatureMap | undefined,
  };
}

export function useFeature(key: FeatureKey): { enabled: boolean; loading: boolean } {
  const { data, isLoading } = useFeatures();
  // During expiry the billing overview intentionally exposes the paid plan's
  // features so existing data remains readable. Database read-only triggers
  // still prevent every operational change until renewal.
  const enabled = data ? data[key] !== false : true;
  return { enabled, loading: isLoading };
}
