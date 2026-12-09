import { PropsWithChildren } from "react";
import { useLocation } from "react-router-dom";
import { useMaintenance } from "@/lib/maintenance/useMaintenance";
import { MaintenanceScreen } from "./MaintenanceScreen";

const ALLOWED_PATHS = [
  "/desktop-login",
  "/desktop-callback",
  "/auth",
  "/signup-pool",
  "/customer-signup",
  "/pending",
];

export function MaintenanceGate({ children }: PropsWithChildren) {
  const location = useLocation();
  const { data, refetch, isFetching } = useMaintenance();

  if (ALLOWED_PATHS.some((p) => location.pathname.startsWith(p))) return <>{children}</>;
  if (!data?.applies_to_me) return <>{children}</>;

  return <MaintenanceScreen status={data} onRetry={() => refetch()} isRefetching={isFetching} />;
}
