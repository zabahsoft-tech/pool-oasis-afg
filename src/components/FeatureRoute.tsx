import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useFeature, type FeatureKey } from "@/hooks/useFeature";
import { Skeleton } from "@/components/ui/skeleton";

export function FeatureRoute({ feature }: { feature: FeatureKey }) {
  const { enabled, loading } = useFeature(feature);
  const location = useLocation();

  if (loading) {
    return <div className="space-y-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-64 w-full" /></div>;
  }
  if (!enabled) {
    return <Navigate to={`/app/locked?f=${encodeURIComponent(feature)}&from=${encodeURIComponent(location.pathname)}`} replace />;
  }
  return <Outlet />;
}
