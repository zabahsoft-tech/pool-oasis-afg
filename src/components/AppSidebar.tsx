import { NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { useFeatures, type FeatureKey } from "@/hooks/useFeature";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NotificationsBell } from "@/components/NotificationsBell";
import { TenantLogo } from "@/components/TenantLogo";
import {
  LayoutDashboard, Users, KeyRound, LogIn as LogInIcon, Settings as SettingsIcon,
  Building2, UserCog, LogOut, Waves, Package, BadgeCheck, ShoppingCart, Boxes,
  BarChart3, Megaphone, ScrollText, Receipt, Calculator, Calendar, LockKeyhole,
  History, TrendingUp, Wallet as WalletIcon, Headphones, Inbox, LayoutTemplate, Palette,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useBranding } from "@/lib/branding/useBranding";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useSupportUnread } from "@/lib/chat/useSupportUnread";

type Item = { to: string; icon: any; label: string; end?: boolean; badge?: number };
type Group = { label: string; items: Item[] };

interface Props { variant?: "tenant" | "admin" }

export function AppSidebar({ variant = "tenant" }: Props) {
  const { t, i18n } = useTranslation();
  const { signOut, tenant, user, roles } = useAuth();
  const { state } = useSidebar();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const collapsed = state === "collapsed";

  const isRtl = i18n.language === "fa-AF" || i18n.language === "ps";

  const isAdmin = roles.includes("tenant_admin");
  const isShopkeeper = roles.includes("shopkeeper");
  const { data: features } = useFeatures();
  const has = (k: FeatureKey) => !features || features[k] !== false;
  const supportUnread = useSupportUnread();

  const groups: Group[] = variant === "admin"
    ? [{
        label: t("nav.tenants"),
        items: [
          { to: "/admin", icon: Building2, label: t("nav.tenants"), end: true },
          { to: "/admin/support", icon: Inbox, label: t("support.inboxNav"), badge: supportUnread },
          { to: "/admin/landing", icon: LayoutTemplate, label: "Landing CMS" },
          { to: "/admin/branding", icon: Palette, label: "Branding" },
        ],
      }]
    : [
        {
          label: t("sidebar.overview"),
          items: [{ to: "/app", icon: LayoutDashboard, label: t("nav.dashboard"), end: true }],
        },
        {
          label: t("sidebar.operations"),
          items: [
            { to: "/app/visits", icon: LogInIcon, label: t("nav.visits") },
            { to: "/app/visits/history", icon: History, label: t("nav.visitsHistory") },
            ...(has("sessions") ? [{ to: "/app/sessions", icon: Calendar, label: t("nav.sessions") }] : []),
            ...(has("keys_management") ? [{ to: "/app/keys", icon: KeyRound, label: t("nav.keys") }] : []),
            ...(isAdmin && has("lockers") ? [{ to: "/app/lockers", icon: LockKeyhole, label: t("nav.lockers") }] : []),
          ],
        },
        {
          label: t("sidebar.sales"),
          items: [
            ...(has("pos") ? [{ to: "/app/pos", icon: ShoppingCart, label: t("nav.pos") }] : []),
            { to: "/app/packages", icon: Package, label: t("nav.packages") },
            { to: "/app/memberships", icon: BadgeCheck, label: t("nav.memberships") },
            ...(isAdmin ? [{ to: "/app/products", icon: Boxes, label: t("nav.products") }] : []),
          ],
        },
        {
          label: t("sidebar.people"),
          items: [
            { to: "/app/customers", icon: Users, label: t("nav.customers") },
            { to: "/app/staff", icon: UserCog, label: t("nav.staff") },
          ],
        },
        {
          label: t("sidebar.finance"),
          items: [
            ...(isAdmin || isShopkeeper ? [{ to: "/app/expenses", icon: Receipt, label: t("nav.expenses") }] : []),
            ...(isAdmin && has("accounting") ? [{ to: "/app/accounting", icon: Calculator, label: t("nav.accounting") }] : []),
            ...(isAdmin ? [{ to: "/app/wallet", icon: WalletIcon, label: t("nav.wallet") }] : []),
          ],
        },
        {
          label: t("sidebar.insights"),
          items: [
            ...(isAdmin ? [{ to: "/app/reports", icon: BarChart3, label: t("nav.reports") }] : []),
            ...(isAdmin && has("insights") ? [{ to: "/app/insights", icon: TrendingUp, label: t("nav.insights") }] : []),
            ...(isAdmin && has("announcements") ? [{ to: "/app/announcements", icon: Megaphone, label: t("nav.announcements") }] : []),
            ...(isAdmin ? [{ to: "/app/audit", icon: ScrollText, label: t("nav.audit") }] : []),
          ],
        },
        {
          label: t("sidebar.system"),
          items: [
            ...(isAdmin ? [{ to: "/app/support", icon: Headphones, label: t("support.nav"), badge: supportUnread }] : []),
            { to: "/app/settings", icon: SettingsIcon, label: t("nav.settings") },
            ...(roles.includes("super_admin") ? [{ to: "/admin", icon: Building2, label: t("nav.tenants") }] : []),
          ],
        },
      ];

  const isActive = (it: Item) =>
    it.end ? pathname === it.to : pathname === it.to || pathname.startsWith(it.to + "/");

  const handleSignOut = async () => { await signOut(); navigate("/auth", { replace: true }); };

  return (
    <Sidebar collapsible="icon" side={isRtl ? "right" : "left"}>
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-2">
          {variant === "admin" || !tenant ? (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Waves className="h-5 w-5" />
            </div>
          ) : (
            <TenantLogo logoUrl={tenant.logo_url} name={tenant.name} size={36} className="shrink-0" />
          )}
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-semibold leading-tight truncate">
                {variant === "admin" ? t("app.name") : (tenant?.name || t("app.name"))}
              </span>
              <span className="text-xs text-muted-foreground truncate">
                {variant === "admin" ? "Super Admin" : (tenant?.city || tenant?.slug || "")}
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((g) => {
          const items = g.items.filter(Boolean);
          if (items.length === 0) return null;
          return (
            <SidebarGroup key={g.label}>

              {!collapsed && <SidebarGroupLabel>{g.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton asChild isActive={isActive(item)} tooltip={item.label}>
                        <NavLink to={item.to} end={item.end} className="flex items-center gap-2">
                          <item.icon className="h-4 w-4 shrink-0" />
                          <span className="flex-1">{item.label}</span>
                          {!!item.badge && item.badge > 0 && (
                            <Badge variant="default" className="h-5 px-1.5 text-[10px]">{item.badge > 99 ? "99+" : item.badge}</Badge>
                          )}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        {!collapsed && (
          <>
            <div className="flex items-center justify-between px-2">
              <LanguageSwitcher />
              <NotificationsBell />
            </div>
            <div className="px-3 py-1 text-xs text-muted-foreground truncate">{user?.email}</div>
          </>
        )}
        <Button variant="ghost" size={collapsed ? "icon" : "default"} className={collapsed ? "" : "w-full justify-start"} onClick={handleSignOut}>
          <LogOut className="h-4 w-4" />
          {!collapsed && <span className="ms-2">{t("nav.signOut")}</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
