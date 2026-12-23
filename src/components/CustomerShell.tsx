import { DeveloperCredit } from "@/components/DeveloperCredit";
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
import { UserMenu } from "@/components/profile/UserMenu";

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
        <div className="w-full flex items-center justify-between px-4 py-3 gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <TenantLogo logoUrl={tenant?.logo_url} name={tenant?.name} size={36} />
            <span className="font-semibold truncate">{tenant?.name || brand.shortName}</span>
          </div>

          <div className="flex items-center gap-2">
            <NotificationsBell />
            <div className="hidden md:block w-32"><LanguageSwitcher /></div>
            <UserMenu customerHome />
          </div>
        </div>
        <nav className="w-full px-2 flex gap-1 overflow-x-auto">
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
      <main className="flex-1 w-full p-4 md:p-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="flex flex-col items-center gap-2 border-t px-4 py-5"><div className="max-w-full truncate text-xs text-muted-foreground">{user?.email}</div><DeveloperCredit /></footer>
    </div>
  );
}
