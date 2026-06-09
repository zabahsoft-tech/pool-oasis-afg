import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useFeature, type FeatureKey } from "@/hooks/useFeature";
import { Skeleton } from "@/components/ui/skeleton";

export function FeatureGate({
  feature, children, fallback,
}: { feature: FeatureKey; children: ReactNode; fallback?: ReactNode }) {
  const { enabled, loading } = useFeature(feature);
  if (loading) return <Skeleton className="h-32 w-full" />;
  if (!enabled) return <>{fallback ?? <Navigate to={`/app/locked?f=${feature}`} replace />}</>;
  return <>{children}</>;
}
