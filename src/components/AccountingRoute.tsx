import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth/AuthContext";

export function AccountingRoute() {
  const { canViewAccounting } = useAuth();
  const location = useLocation();
  return canViewAccounting
    ? <Outlet />
    : <Navigate to="/app" replace state={{ from: location.pathname, accountingDenied: true }} />;
}
