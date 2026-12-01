import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth/AuthContext";
import { EmailVerifyGate } from "@/components/onboarding/EmailVerifyGate";
import { useOnboardingStatus } from "@/lib/onboarding";

interface Props {
  requireSuperAdmin?: boolean;
  requireCustomer?: boolean;
}

export function ProtectedRoute({ requireSuperAdmin, requireCustomer }: Props) {
  const { session, loading, roles, tenant } = useAuth();
  const location = useLocation();
  const isOwner = roles.includes("tenant_admin") && !roles.includes("super_admin");
  const onboarding = useOnboardingStatus(tenant?.id, isOwner && !requireSuperAdmin && !requireCustomer);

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
    return <EmailVerifyGate><Outlet /></EmailVerifyGate>;
  }

  if (requireCustomer) {
    if (!roles.includes("customer")) return <Navigate to="/app" replace />;
    return <EmailVerifyGate><Outlet /></EmailVerifyGate>;
  }

  // Signed in but not part of any pool yet.
  if (roles.length === 0 && !tenant) {
    return location.pathname === "/welcome" ? <Outlet /> : <Navigate to="/welcome" replace />;
  }
  if (location.pathname === "/welcome") return <Navigate to="/app" replace />;

  // Tenant area:
  if (isCustomerOnly) return <Navigate to="/me" replace />;
  if (roles.includes("super_admin") && !tenant) {
    return <Navigate to="/admin" replace />;
  }
  if (tenant && tenant.status !== "active") {
    return <Navigate to="/pending" replace />;
  }
  const onWizard = location.pathname === "/app/onboarding";
  if (isOwner && onboarding.data && !onboarding.data.completed && !onWizard) {
    return <Navigate to="/app/onboarding" replace />;
  }
  return <EmailVerifyGate><Outlet /></EmailVerifyGate>;
}
