import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NotificationsBell } from "@/components/NotificationsBell";
import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import { TenantLogo } from "@/components/TenantLogo";
import { useBranding } from "@/lib/branding/useBranding";
import { User, BadgeCheck, LogIn as LogInIcon, ShoppingBag, LogOut, Calendar } from "lucide-react";

export function CustomerShell() {
  const { t } = useTranslation();
  const { signOut, user, tenant } = useAuth();
  const navigate = useNavigate();
  const brand = useBranding();

  const nav = [
    { to: "/me", icon: User, label: t("portal.profile"), end: true },
    { to: "/me/book", icon: Calendar, label: t("portal.book") },
    { to: "/me/memberships", icon: BadgeCheck, label: t("nav.memberships") },
    { to: "/me/visits", icon: LogInIcon, label: t("portal.visits") },
    { to: "/me/purchases", icon: ShoppingBag, label: t("portal.purchases") },
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <ImpersonationBanner />
      <header className="bg-card border-b">
        <div className="max-w-4xl mx-auto flex items-center justify-between px-4 py-3 gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <TenantLogo logoUrl={tenant?.logo_url} name={tenant?.name} size={36} />
            <span className="font-semibold truncate">{tenant?.name || brand.shortName}</span>
          </div>

          <div className="flex items-center gap-2">
            <NotificationsBell />
            <div className="hidden md:block w-32"><LanguageSwitcher /></div>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 me-2" />{t("nav.signOut")}
            </Button>
          </div>
        </div>
        <nav className="max-w-4xl mx-auto px-2 flex gap-1 overflow-x-auto">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2 text-sm border-b-2 transition-colors ${
                  isActive ? "border-primary text-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground"
                }`
              }>
              <n.icon className="h-4 w-4" />
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6">
        <Outlet />
      </main>
      <div className="text-center text-xs text-muted-foreground py-4 truncate">{user?.email}</div>
    </div>
  );
}
