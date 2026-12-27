import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { makePersister, shouldDehydrateQuery, clearAllPersistedCaches } from "@/lib/queryPersister";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AccountingRoute } from "@/components/AccountingRoute";
import { FeatureRoute } from "@/components/FeatureRoute";
import { AppShell } from "@/components/AppShell";

import { BrandingEffects } from "@/components/BrandingEffects";
import { CustomerShell } from "@/components/CustomerShell";
import Landing from "@/pages/Landing";
import FeaturesPage from "@/pages/site/FeaturesPage";
import PricingPage from "@/pages/site/PricingPage";
import AboutPage from "@/pages/site/AboutPage";
import ContactPage from "@/pages/site/ContactPage";
import DesktopSignIn from "@/pages/DesktopSignIn";
import Auth from "@/pages/Auth";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import SignupPool from "@/pages/SignupPool";
import CustomerSignup from "@/pages/CustomerSignup";
import PendingApproval from "@/pages/PendingApproval";
import Dashboard from "@/pages/Dashboard";
import Onboarding from "@/pages/app/Onboarding";
import Welcome from "@/pages/Welcome";
import Customers from "@/pages/Customers";
import CustomerDetail from "@/pages/CustomerDetail";
import CustomerNew from "@/pages/CustomerNew";
import CustomerEdit from "@/pages/CustomerEdit";
import Keys from "@/pages/Keys";
import Visits from "@/pages/Visits";
import Packages from "@/pages/Packages";
import Memberships from "@/pages/Memberships";
import Products from "@/pages/Products";
import SupplierHistory from "@/pages/SupplierHistory";
import POS from "@/pages/POS";
import Shifts from "@/pages/Shifts";
import ShiftDetail from "@/pages/ShiftDetail";
import Payments from "@/pages/Payments";
import Reports from "@/pages/Reports";
import Announcements from "@/pages/Announcements";
import Audit from "@/pages/Audit";
import Expenses from "@/pages/Expenses";
import Accounting from "@/pages/Accounting";
import Partners from "@/pages/Partners";
import MoneyAccounts from "@/pages/MoneyAccounts";
import Lockers from "@/pages/Lockers";
import Sessions from "@/pages/Sessions";
import VisitsHistory from "@/pages/VisitsHistory";
import CustomerBook from "@/pages/CustomerBook";
import Settings from "@/pages/Settings";
import Staff from "@/pages/Staff";
import HR from "@/pages/HR";
import AttendanceDesk from "@/pages/AttendanceDesk";
import Insights from "@/pages/Insights";
import SuperAdmin from "@/pages/SuperAdmin";
import Support from "@/pages/Support";
import SupportInbox from "@/pages/admin/SupportInbox";
import LandingEditor from "@/pages/admin/LandingEditor";
import BrandingPage from "@/pages/admin/Branding";
import DocumentsEditor from "@/pages/admin/DocumentsEditor";
import CustomerPortal from "@/pages/CustomerPortal";
import CustomerMemberships from "@/pages/CustomerMemberships";
import CustomerVisits from "@/pages/CustomerVisits";
import CustomerPurchases from "@/pages/CustomerPurchases";
import Wallet from "@/pages/Wallet";
import LockedFeature from "@/pages/LockedFeature";
import NotificationsPage from "@/pages/app/Notifications";
import NotificationSettings from "@/pages/app/NotificationSettings";
import ProfilePage from "@/pages/app/Profile";
import NotFound from "@/pages/NotFound";
import Docs from "@/pages/Docs";
import HelpEditor from "@/pages/admin/HelpEditor";
import PublicSite from "@/pages/PublicSite";
import WebsiteBuilder from "@/pages/WebsiteBuilder";
import { MaintenanceGate } from "@/components/maintenance/MaintenanceGate";
import { SuperAdminBypassBar } from "@/components/maintenance/SuperAdminBypassBar";

declare const __APP_VERSION__: string;

import { queryRetry, queryRetryDelay } from "@/lib/queryRetry";
import { RootErrorBoundary } from "@/components/errors/RootErrorBoundary";
import { OfflineBanner } from "@/components/errors/OfflineBanner";
import { ErrorScreen } from "@/components/errors/ErrorScreen";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 24 * 60 * 60 * 1000,
      retry: queryRetry,
      retryDelay: queryRetryDelay,
      refetchOnMount: "always",
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: queryRetry,
      retryDelay: queryRetryDelay,
    },
  },
});

function useScopedPersister() {
  const [scope, setScope] = useState<string>("anon");
  useEffect(() => {
    let prev: string | null = null;
    supabase.auth.getUser().then(({ data }) => {
      const next = data.user?.id ?? "anon";
      prev = next;
      setScope(next);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const next = session?.user?.id ?? "anon";
      if (event === "SIGNED_OUT" || (prev && prev !== next)) {
        clearAllPersistedCaches();
        queryClient.clear();
      }
      prev = next;
      setScope(next);
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  const persister = useMemo(() => makePersister(scope), [scope]);
  return { scope, persister };
}

export default function App() {
  const { scope, persister } = useScopedPersister();
  return (
    <PersistQueryClientProvider
      key={scope}
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 24 * 60 * 60 * 1000,
        buster: __APP_VERSION__,
        dehydrateOptions: { shouldDehydrateQuery },
      }}
    >
      <TooltipProvider>
        <AuthProvider>
          <Toaster richColors position="top-center" />
          <BrowserRouter>
            <OfflineBanner />
            <RootErrorBoundary>
              <BrandingEffects />
              <SuperAdminBypassBar />
              <MaintenanceGate>
              <Routes>
                <Route path="/desktop-login" element={<DesktopSignIn />} />
                <Route path="/desktop-callback" element={<DesktopSignIn />} />
                <Route path="/" element={<Landing />} />
                <Route path="/features" element={<FeaturesPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/signup-pool" element={<SignupPool />} />
                <Route path="/customer-signup" element={<CustomerSignup />} />
                <Route path="/pending" element={<PendingApproval />} />
                <Route path="/docs" element={<Docs />} />
                <Route path="/docs/:section" element={<Docs />} />
                <Route path="/docs/:section/:topic" element={<Docs />} />


              <Route element={<ProtectedRoute />}>
                <Route path="/app/onboarding" element={<Onboarding />} />
                <Route path="/welcome" element={<Welcome />} />
                <Route element={<AppShell />}>
                  <Route path="/app" element={<Dashboard />} />
                  <Route path="/app/customers" element={<Customers />} />
                  <Route path="/app/customers/new" element={<CustomerNew />} />
                  <Route path="/app/customers/:id/edit" element={<CustomerEdit />} />
                  <Route path="/app/customers/:id" element={<CustomerDetail />} />
                  <Route element={<FeatureRoute feature="keys_management" />}>
                    <Route path="/app/keys" element={<Keys />} />
                  </Route>
                  <Route path="/app/visits" element={<Visits />} />
                  <Route path="/app/visits/history" element={<VisitsHistory />} />
                  <Route element={<FeatureRoute feature="sessions" />}>
                    <Route path="/app/sessions" element={<Sessions />} />
                  </Route>
                  <Route element={<FeatureRoute feature="lockers" />}>
                    <Route path="/app/lockers" element={<Lockers />} />
                  </Route>

                  <Route element={<FeatureRoute feature="pos" />}>
                    <Route element={<AccountingRoute manage />}>
                      <Route path="/app/pos" element={<POS />} />
                    </Route>
                  </Route>
                  <Route element={<AccountingRoute />}>
                    <Route path="/app/payments" element={<Payments />} />
                    <Route path="/app/shifts" element={<Shifts />} />
                    <Route path="/app/shifts/:id" element={<ShiftDetail />} />
                    <Route path="/app/packages" element={<Packages />} />
                    <Route path="/app/memberships" element={<Memberships />} />
                    <Route path="/app/products" element={<Products />} />
                    <Route element={<AccountingRoute manage />}>
                      <Route path="/app/products/suppliers/:id" element={<SupplierHistory />} />
                    </Route>
                    <Route path="/app/reports" element={<Reports />} />
                    <Route path="/app/expenses" element={<Expenses />} />
                    <Route element={<FeatureRoute feature="accounting" />}>
                      <Route path="/app/accounting" element={<Accounting />} />
                      <Route element={<AccountingRoute manage />}>
                        <Route path="/app/partners" element={<Partners />} />
                        <Route path="/app/money-accounts" element={<MoneyAccounts />} />
                      </Route>
                    </Route>
                    <Route element={<FeatureRoute feature="insights" />}>
                      <Route path="/app/insights" element={<Insights />} />
                    </Route>
                    <Route path="/app/wallet" element={<Wallet />} />
                  </Route>
                  <Route element={<FeatureRoute feature="announcements" />}>
                    <Route path="/app/announcements" element={<Announcements />} />
                  </Route>
                  <Route path="/app/audit" element={<Audit />} />
                  <Route path="/app/staff" element={<Staff />} />
                  <Route path="/app/hr" element={<HR />} />
                  <Route path="/app/attendance-desk" element={<AttendanceDesk />} />
                  <Route path="/app/locked" element={<LockedFeature />} />
                  <Route path="/app/support" element={<Support />} />
                  <Route path="/app/settings" element={<Settings />} />
                  <Route path="/app/notifications" element={<NotificationsPage />} />
                  <Route path="/app/settings/notifications" element={<NotificationSettings />} />
                  <Route path="/app/profile" element={<ProfilePage />} />
                  <Route path="/app/settings/documents" element={<DocumentsEditor mode="tenant" />} />
                  <Route path="/app/website" element={<WebsiteBuilder />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute requireCustomer />}>
                <Route element={<CustomerShell />}>
                  <Route path="/me" element={<CustomerPortal />} />
                  <Route path="/me/memberships" element={<CustomerMemberships />} />
                  <Route path="/me/visits" element={<CustomerVisits />} />
                  <Route path="/me/purchases" element={<CustomerPurchases />} />
                  <Route path="/me/book" element={<CustomerBook />} />
                  <Route path="/me/profile" element={<ProfilePage variant="customer" />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute requireSuperAdmin />}>
                <Route element={<AppShell variant="admin" />}>
                  <Route path="/admin" element={<SuperAdmin />} />
                  <Route path="/admin/support" element={<SupportInbox />} />
                  <Route path="/admin/landing" element={<LandingEditor />} />
                  <Route path="/admin/branding" element={<BrandingPage />} />
                  <Route path="/admin/help" element={<HelpEditor />} />
                  <Route path="/admin/documents" element={<DocumentsEditor mode="global" />} />
                </Route>
              </Route>

              <Route path="/error" element={<ErrorScreen variant="generic" />} />
              <Route path="/:handle" element={<PublicSite />} />
              <Route path="/:handle/:page" element={<PublicSite />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </MaintenanceGate>
            </RootErrorBoundary>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </PersistQueryClientProvider>
  );
}

