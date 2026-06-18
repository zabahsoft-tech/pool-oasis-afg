import { Outlet, useNavigate } from "react-router-dom";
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
import { useNotificationsRealtime } from "@/hooks/useNotificationsRealtime";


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
  const { signOut, tenant } = useAuth();
  const navigate = useNavigate();
  const brand = useBranding();
  useNotificationsRealtime();


  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-muted/30">
        <div className="hidden md:block">
          <AppSidebar variant={variant} />
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          <ImpersonationBanner />
          <header className="flex items-center justify-between border-b bg-card px-3 py-2 md:px-4">
            <div className="flex items-center gap-2">
              <div className="hidden md:block">
                <AppSidebarTrigger />
              </div>
              <div className="md:hidden flex items-center gap-2 min-w-0">
                <TenantLogo logoUrl={tenant?.logo_url} name={tenant?.name} size={28} />
                <span className="font-semibold text-sm truncate">{tenant?.name || brand.shortName}</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="icon" title="Help">
                <a href="/docs"><HelpCircle className="h-4 w-4" /></a>
              </Button>
              <div className="md:hidden flex items-center gap-1">
                <NotificationsBell />
                <Button variant="ghost" size="sm" onClick={handleSignOut}>
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto pb-20 md:pb-8">
            <Outlet />
          </main>
        </div>

        <MobileBottomNav variant={variant} />
      </div>
    </SidebarProvider>
  );
}
