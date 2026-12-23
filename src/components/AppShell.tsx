import { DeveloperCredit } from "@/components/DeveloperCredit";
import { BrandLogo } from "@/components/BrandLogo";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { isOfficerOnly, officerPathAllowed } from "@/lib/hr/attendanceDesk";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { NotificationsBell } from "@/components/NotificationsBell";
import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { TenantLogo } from "@/components/TenantLogo";
import { useBranding } from "@/lib/branding/useBranding";
import { LogOut, PanelLeft, PanelRight, HelpCircle } from "lucide-react";
import { UserMenu } from "@/components/profile/UserMenu";
import { ClockButton } from "@/components/hr/ClockButton";
import { useNotificationsRealtime } from "@/hooks/useNotificationsRealtime";
import { PlanExpirationBanner } from "@/components/billing/PlanExpirationBanner";


function AppSidebarTrigger() {
  const { t, i18n } = useTranslation();
  const { toggleSidebar } = useSidebar();
  const isRtl = i18n.language === "fa-AF" || i18n.language === "ps";
  const Icon = isRtl ? PanelRight : PanelLeft;
  return (
    <Button
      data-sidebar="trigger"
      variant="ghost"
      size="icon"
      className="h-7 w-7"
      onClick={toggleSidebar}
      title={t("sidebar.toggle")}
    >
      <Icon className="h-4 w-4" />
      <span className="sr-only">{t("sidebar.toggle")}</span>
    </Button>
  );
}

interface Props {
  variant?: "tenant" | "admin";
}

export function AppShell({ variant = "tenant" }: Props) {
  const { t } = useTranslation();
  const { signOut, tenant, roles } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const brand = useBranding();
  useNotificationsRealtime();
  const officerBlocked = variant === "tenant" && isOfficerOnly(roles) && !officerPathAllowed(pathname);


  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  if (officerBlocked) return <Navigate to="/app/attendance-desk" replace />;
  return (
    <SidebarProvider>
      <div className="relative flex min-h-screen w-full bg-background">
        {/* Ambient gradient backdrop */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.08),transparent_55%),radial-gradient(ellipse_at_bottom_right,hsl(var(--primary)/0.06),transparent_50%)]"
        />

        <div className="hidden md:block">
          <AppSidebar variant={variant} />
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          <ImpersonationBanner />
          {variant === "tenant" && <PlanExpirationBanner />}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/60 surface-glass px-3 md:px-5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="hidden md:block">
                <AppSidebarTrigger />
              </div>
              <div className="md:hidden flex items-center gap-2 min-w-0">
                {variant === "admin" || !tenant ? <BrandLogo size={30} /> : <TenantLogo logoUrl={tenant.logo_url} name={tenant.name} size={30} />}
                <span className="font-display font-semibold text-sm truncate">{tenant?.name || brand.shortName}</span>
              </div>
              <div className="hidden md:flex items-center gap-2 min-w-0">
                <span className="font-display font-semibold text-sm truncate text-foreground/90">
                  {variant === "admin" ? brand.shortName : (tenant?.name || brand.shortName)}
                </span>
                {variant !== "admin" && tenant?.city && (
                  <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground truncate">
                    · {tenant.city}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {variant === "tenant" && <ClockButton />}
              <div className="flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 px-1 py-1">
                <Button asChild variant="ghost" size="icon" className="h-8 w-8 rounded-full" title={t("nav.help", { defaultValue: "Help" })}>
                  <a href="/docs"><HelpCircle className="h-4 w-4" /></a>
                </Button>
                <NotificationsBell />
              </div>
              <UserMenu />
            </div>
          </header>

          <main key={typeof window !== "undefined" ? window.location.pathname : ""} className="flex-1 w-full min-w-0 px-4 py-4 md:px-6 lg:px-8 md:py-6 pb-24 md:pb-10 animate-fade-in bg-gradient-to-b from-muted/30 to-background">
            <Outlet />
          </main>
          <footer className="flex justify-center border-t border-border/60 px-4 pt-4 pb-24 md:pb-5"><DeveloperCredit /></footer>
        </div>

        <MobileBottomNav variant={variant} />
      </div>
    </SidebarProvider>
  );
}
