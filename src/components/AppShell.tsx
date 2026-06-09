import { Outlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { NotificationsBell } from "@/components/NotificationsBell";
import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { LogOut, Waves, PanelLeft, PanelRight } from "lucide-react";

interface Props {
  variant?: "tenant" | "admin";
}

export function AppShell({ variant = "tenant" }: Props) {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-muted/30">
        <AppSidebar variant={variant} />

        <div className="flex-1 flex flex-col min-w-0">
          <ImpersonationBanner />
          <header className="flex items-center justify-between border-b bg-card px-3 py-2 md:px-4">
            <div className="flex items-center gap-2">
              <SidebarTrigger />
              <div className="md:hidden flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Waves className="h-4 w-4" />
                </div>
                <span className="font-semibold text-sm">{t("app.name")}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 md:hidden">
              <NotificationsBell />
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </header>

          <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
