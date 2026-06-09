import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NotificationsBell } from "@/components/NotificationsBell";
import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import { useFeatures, type FeatureKey } from "@/hooks/useFeature";
import {
  LayoutDashboard,
  Users,
  KeyRound,
  LogIn as LogInIcon,
  Settings as SettingsIcon,
  Building2,
  UserCog,
  LogOut,
  Waves,
  Package,
  BadgeCheck,
  ShoppingCart,
  Boxes,
  BarChart3,
  Megaphone,
  ScrollText,
  Receipt,
  Calculator,
  Calendar,
  LockKeyhole,
  History,
  TrendingUp,
  Wallet as WalletIcon,
} from "lucide-react";

interface Props {
  variant?: "tenant" | "admin";
}

export function AppShell({ variant = "tenant" }: Props) {
  const { t } = useTranslation();
  const { signOut, tenant, user, roles } = useAuth();
  const navigate = useNavigate();

  const isAdmin = roles.includes("tenant_admin");
  const isShopkeeper = roles.includes("shopkeeper");
  const { data: features } = useFeatures();
  const has = (k: FeatureKey) => !features || features[k] !== false;

  const tenantNav = [
    { to: "/app", icon: LayoutDashboard, label: t("nav.dashboard"), end: true },
    { to: "/app/visits", icon: LogInIcon, label: t("nav.visits") },
    { to: "/app/visits/history", icon: History, label: t("nav.visitsHistory") },
    ...(has("sessions") ? [{ to: "/app/sessions", icon: Calendar, label: t("nav.sessions") }] : []),
    ...(has("pos") ? [{ to: "/app/pos", icon: ShoppingCart, label: t("nav.pos") }] : []),
    { to: "/app/customers", icon: Users, label: t("nav.customers") },
    { to: "/app/packages", icon: Package, label: t("nav.packages") },
    { to: "/app/memberships", icon: BadgeCheck, label: t("nav.memberships") },
    ...(isAdmin ? [{ to: "/app/products", icon: Boxes, label: t("nav.products") }] : []),
    ...(has("keys_management") ? [{ to: "/app/keys", icon: KeyRound, label: t("nav.keys") }] : []),
    ...(isAdmin && has("lockers") ? [{ to: "/app/lockers", icon: LockKeyhole, label: t("nav.lockers") }] : []),
    ...(isAdmin || isShopkeeper ? [{ to: "/app/expenses", icon: Receipt, label: t("nav.expenses") }] : []),
    ...(isAdmin ? [{ to: "/app/reports", icon: BarChart3, label: t("nav.reports") }] : []),
    ...(isAdmin && has("accounting") ? [{ to: "/app/accounting", icon: Calculator, label: t("nav.accounting") }] : []),
    ...(isAdmin && has("insights") ? [{ to: "/app/insights", icon: TrendingUp, label: t("nav.insights") }] : []),
    ...(isAdmin && has("announcements") ? [{ to: "/app/announcements", icon: Megaphone, label: t("nav.announcements") }] : []),
    ...(isAdmin ? [{ to: "/app/audit", icon: ScrollText, label: t("nav.audit") }] : []),
    ...(isAdmin ? [{ to: "/app/wallet", icon: WalletIcon, label: t("nav.wallet") }] : []),
    { to: "/app/staff", icon: UserCog, label: t("nav.staff") },
    { to: "/app/settings", icon: SettingsIcon, label: t("nav.settings") },
  ];
  const adminNav = [{ to: "/admin", icon: Building2, label: t("nav.tenants"), end: true }];
  const nav = variant === "admin" ? adminNav : tenantNav;

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="hidden md:flex w-64 flex-col border-e bg-card">
        <div className="flex items-center gap-2 px-6 py-5 border-b">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Waves className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold leading-tight">{t("app.name")}</span>
            <span className="text-xs text-muted-foreground truncate max-w-[140px]">
              {variant === "admin" ? "Super Admin" : tenant?.name}
            </span>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
          {roles.includes("super_admin") && variant !== "admin" && (
            <NavLink
              to="/admin"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Building2 className="h-4 w-4" />
              {t("nav.tenants")}
            </NavLink>
          )}
        </nav>
        <div className="p-3 border-t space-y-2">
          <div className="flex items-center justify-between">
            <LanguageSwitcher />
            <NotificationsBell />
          </div>
          <div className="px-3 py-2 text-xs text-muted-foreground truncate">{user?.email}</div>
          <Button variant="ghost" className="w-full justify-start" onClick={handleSignOut}>
            <LogOut className="h-4 w-4 me-2" /> {t("nav.signOut")}
          </Button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <ImpersonationBanner />
        <header className="md:hidden flex items-center justify-between border-b bg-card px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Waves className="h-4 w-4" />
            </div>
            <span className="font-semibold">{t("app.name")}</span>
          </div>
          <div className="flex items-center gap-1">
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
  );
}
