import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth/AuthContext";

export function AccountingRoute({ manage = false }: { manage?: boolean }) {
  const { canViewAccounting, canManageAccounting } = useAuth();
  const location = useLocation();
  return (manage ? canManageAccounting : canViewAccounting)
    ? <Outlet />
    : <Navigate to="/app" replace state={{ from: location.pathname, accountingDenied: true }} />;
}
