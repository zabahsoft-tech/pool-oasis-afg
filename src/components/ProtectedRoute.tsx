import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth/AuthContext";

interface Props {
  requireSuperAdmin?: boolean;
  requireCustomer?: boolean;
}

export function ProtectedRoute({ requireSuperAdmin, requireCustomer }: Props) {
  const { session, loading, roles, tenant } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!session) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  const isCustomerOnly =
    roles.length > 0 && roles.every((r) => r === "customer");

  if (requireSuperAdmin) {
    if (!roles.includes("super_admin")) return <Navigate to="/app" replace />;
    return <Outlet />;
  }

  if (requireCustomer) {
    if (!roles.includes("customer")) return <Navigate to="/app" replace />;
    return <Outlet />;
  }

  // Tenant area:
  if (isCustomerOnly) return <Navigate to="/me" replace />;
  if (roles.includes("super_admin") && !tenant) {
    return <Navigate to="/admin" replace />;
  }
  if (tenant && tenant.status !== "active") {
    return <Navigate to="/pending" replace />;
  }
  return <Outlet />;
}
