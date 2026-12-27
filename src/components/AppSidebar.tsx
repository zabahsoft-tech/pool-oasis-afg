import { NavLink, useLocation } from "react-router-dom";
import { Landmark, ClipboardCheck } from "lucide-react";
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
  History, TrendingUp, Wallet as WalletIcon, Headphones, Inbox, LayoutTemplate, Palette, FileText, Globe,
  CalendarClock,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useBranding } from "@/lib/branding/useBranding";
import { canUseAttendanceDesk, isOfficerOnly } from "@/lib/hr/attendanceDesk";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useSupportUnread } from "@/lib/chat/useSupportUnread";

type Item = { to: string; icon: any; label: string; end?: boolean; badge?: number };
type Group = { label: string; items: Item[] };

interface Props { variant?: "tenant" | "admin" }

export function AppSidebar({ variant = "tenant" }: Props) {
  const { t, i18n } = useTranslation();
  const { signOut, tenant, user, roles, canViewAccounting, canManageAccounting } = useAuth();
  const { state } = useSidebar();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const collapsed = state === "collapsed";

  const isRtl = i18n.language === "fa-AF" || i18n.language === "ps";

  const isAdmin = roles.includes("tenant_admin");
  const { data: features } = useFeatures();
  const has = (k: FeatureKey) => !features || features[k] !== false;
  const supportUnread = useSupportUnread();
  const brand = useBranding();

  const groups: Group[] = variant === "tenant" && isOfficerOnly(roles)
    ? [{ label: t("hr.title"), items: [{ to: "/app/attendance-desk", icon: ClipboardCheck, label: t("desk.title") }] }]
    : variant === "admin"
    ? [{
        label: t("nav.tenants"),
        items: [
          { to: "/admin", icon: Building2, label: t("nav.tenants"), end: true },
          { to: "/admin/support", icon: Inbox, label: t("support.inboxNav"), badge: supportUnread },
          { to: "/admin/landing", icon: LayoutTemplate, label: t("nav.landingCms") },
          { to: "/admin/branding", icon: Palette, label: t("branding.title") },
          { to: "/admin/documents", icon: FileText, label: t("documents.nav") },
          { to: "/admin/help", icon: FileText, label: t("help.title") },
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
            { to: "/app/lockers", icon: LockKeyhole, label: t("nav.lockers") },
          ],
        },
        {
          label: t("sidebar.sales"),
          items: [
            ...(canManageAccounting && has("pos") ? [{ to: "/app/pos", icon: ShoppingCart, label: t("nav.pos") }] : []),
            ...(canViewAccounting ? [{ to: "/app/packages", icon: Package, label: t("nav.packages") }] : []),
            ...(canViewAccounting ? [{ to: "/app/memberships", icon: BadgeCheck, label: t("nav.memberships") }] : []),
            ...(canViewAccounting ? [{ to: "/app/products", icon: Boxes, label: t("nav.products") }] : []),
          ],
        },
        {
          label: t("sidebar.people"),
          items: [
            { to: "/app/customers", icon: Users, label: t("nav.customers") },
            ...(isAdmin || roles.includes("super_admin") ? [{ to: "/app/staff", icon: UserCog, label: t("nav.staff") }] : []),
            ...(roles.some((r) => r === "tenant_admin" || r === "receptionist" || r === "shopkeeper") ? [{ to: "/app/hr", icon: CalendarClock, label: t("hr.title") }] : []),
            ...(canUseAttendanceDesk(roles, canManageAccounting) ? [{ to: "/app/attendance-desk", icon: ClipboardCheck, label: t("desk.title") }] : []),
          ],
        },
        {
          label: t("sidebar.finance"),
          items: [
            ...(canViewAccounting ? [{ to: "/app/payments", icon: Receipt, label: t("paymentsPage.title") }] : []),
            ...(canViewAccounting ? [{ to: "/app/shifts", icon: History, label: t("shifts.title") }] : []),
            ...(canViewAccounting ? [{ to: "/app/expenses", icon: Receipt, label: t("nav.expenses") }] : []),
            ...(canViewAccounting && has("accounting") ? [{ to: "/app/accounting", icon: Calculator, label: t("nav.accounting") }] : []),
            ...(canManageAccounting && has("accounting") ? [{ to: "/app/partners", icon: Users, label: t("partners.title") }] : []),
            ...(canViewAccounting ? [{ to: "/app/money-accounts", icon: Landmark, label: t("moneyAccounts.title") }] : []),
            ...(canViewAccounting ? [{ to: "/app/wallet", icon: WalletIcon, label: t("nav.wallet") }] : []),
          ],
        },
        {
          label: t("sidebar.insights"),
          items: [
            ...(canViewAccounting ? [{ to: "/app/reports", icon: BarChart3, label: t("nav.reports") }] : []),
            ...(canViewAccounting && has("insights") ? [{ to: "/app/insights", icon: TrendingUp, label: t("nav.insights") }] : []),
            ...(isAdmin && has("announcements") ? [{ to: "/app/announcements", icon: Megaphone, label: t("nav.announcements") }] : []),
            ...(isAdmin ? [{ to: "/app/audit", icon: ScrollText, label: t("nav.audit") }] : []),
          ],
        },
        {
          label: t("sidebar.system"),
          items: [
            ...(isAdmin ? [{ to: "/app/support", icon: Headphones, label: t("support.nav"), badge: supportUnread }] : []),
            ...(isAdmin ? [{ to: "/app/website", icon: Globe, label: t("site.nav") }] : []),
            ...(isAdmin ? [{ to: "/app/settings/documents", icon: FileText, label: t("documents.nav", "Documents") }] : []),
            { to: "/app/settings", icon: SettingsIcon, label: t("nav.settings") },
            ...(roles.includes("super_admin") ? [{ to: "/admin", icon: Building2, label: t("nav.tenants") }] : []),
          ],
        },
      ];

  const matches = (it: Item) =>
    it.end ? pathname === it.to : pathname === it.to || pathname.startsWith(it.to + "/");
  // Only the most specific matching link is active (e.g. Visit history, not Visits too).
  const activeTo = groups.flatMap((g) => g.items).filter(matches)
    .reduce<string | null>((best, it) => (!best || it.to.length > best.length ? it.to : best), null);
  const isActive = (it: Item) => it.to === activeTo;

  const handleSignOut = async () => { await signOut(); navigate("/auth", { replace: true }); };

  return (
    <Sidebar collapsible="icon" side={isRtl ? "right" : "left"}>
      <SidebarHeader className="border-b border-sidebar-border/60">
        <div className={`flex items-center gap-3 rounded-xl bg-gradient-to-br from-primary/12 via-primary/5 to-transparent ${collapsed ? "p-2 justify-center" : "p-2.5"}`}>
          {variant === "admin" || !tenant ? (
            <BrandLogo size={36} />
          ) : (
            <TenantLogo logoUrl={tenant.logo_url} name={tenant.name} size={36} className="shrink-0 ring-1 ring-primary/20 rounded-md" />
          )}
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-display font-semibold leading-tight truncate text-sm">
                {variant === "admin" ? brand.shortName : (tenant?.name || brand.shortName)}
              </span>
              <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground truncate">
                {variant === "admin" ? t("nav.superAdmin") : (tenant?.city || tenant?.slug || "")}
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-1">
        {groups.map((g) => {
          const items = g.items.filter(Boolean);
          if (items.length === 0) return null;
          return (
            <SidebarGroup key={g.label} className="py-1">
              {!collapsed && (
                <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground/80 px-3 mt-2 mb-1">
                  {g.label}
                </SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const active = isActive(item);
                    return (
                      <SidebarMenuItem key={item.to}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          tooltip={item.label}
                          className={`group relative rounded-lg transition-all data-[active=true]:bg-[image:var(--gradient-primary)] data-[active=true]:text-primary-foreground data-[active=true]:shadow-glow data-[active=true]:font-medium hover:bg-sidebar-accent/70`}
                        >
                          <NavLink to={item.to} end className="flex w-full items-center justify-start gap-2.5">
                            <item.icon className={`h-4 w-4 shrink-0 transition-colors ${active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-primary"}`} />
                            <span className="flex-1 text-start text-sm">{item.label}</span>
                            {!!item.badge && item.badge > 0 && (
                              <Badge
                                variant="default"
                                className={`h-5 px-1.5 text-[10px] ring-1 ${active ? "bg-primary-foreground/20 text-primary-foreground ring-primary-foreground/30" : "bg-primary text-primary-foreground ring-primary/30"}`}
                              >
                                {item.badge > 99 ? "99+" : item.badge}
                              </Badge>
                            )}
                          </NavLink>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/60 gap-2 p-2">
        {!collapsed && (
          <>
            <div className="flex items-center justify-between rounded-full border border-sidebar-border/60 bg-sidebar-accent/40 px-1 py-1">
              <LanguageSwitcher />
              <NotificationsBell />
            </div>
            <div className="px-2 text-[11px] text-muted-foreground truncate">{user?.email}</div>
          </>
        )}
        <Button
          variant="ghost"
          size={collapsed ? "icon" : "default"}
          className={`${collapsed ? "" : "w-full justify-start"} text-muted-foreground hover:text-destructive hover:bg-destructive/10`}
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && <span className="ms-2">{t("nav.signOut")}</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
