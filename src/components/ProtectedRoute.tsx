import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth/AuthContext";
import { EmailVerifyGate } from "@/components/onboarding/EmailVerifyGate";
import { useOnboardingStatus } from "@/lib/onboarding";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "react-i18next";
import { ShieldOff } from "lucide-react";

interface Props {
  requireSuperAdmin?: boolean;
  requireCustomer?: boolean;
}

export function ProtectedRoute({ requireSuperAdmin, requireCustomer }: Props) {
  const { session, loading, roles, tenant, accountActive, signOut } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();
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
  if (!accountActive) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <ShieldOff className="mx-auto mb-2 h-10 w-10 text-muted-foreground" />
            <CardTitle>{t("auth.accountInactiveTitle", "Account inactive")}</CardTitle>
            <CardDescription>{t("auth.accountInactive", "Your account is inactive. Contact your pool owner to restore access.")}</CardDescription>
          </CardHeader>
          <CardContent><Button variant="outline" onClick={signOut}>{t("auth.signOut", "Sign out")}</Button></CardContent>
        </Card>
      </div>
    );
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
