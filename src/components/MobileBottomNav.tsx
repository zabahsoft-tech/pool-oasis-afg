import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";
import { useFeatures, type FeatureKey } from "@/hooks/useFeature";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, KeyRound, LogIn as LogInIcon, Settings as SettingsIcon,
  Building2, UserCog, LogOut, Package, BadgeCheck, ShoppingCart, Boxes,
  BarChart3, Megaphone, ScrollText, Receipt, Calculator, Calendar, LockKeyhole,
  History, TrendingUp, Wallet as WalletIcon, MoreHorizontal, Inbox, LayoutTemplate, Palette, FileText,
  ClipboardCheck,
} from "lucide-react";
import { useState } from "react";
import { canUseAttendanceDesk, isOfficerOnly } from "@/lib/hr/attendanceDesk";

type Item = { to: string; icon: any; label: string; end?: boolean };

interface Props { variant?: "tenant" | "admin" }

export function MobileBottomNav({ variant = "tenant" }: Props) {
  const { t } = useTranslation();
  const { roles, signOut, canViewAccounting, canManageAccounting } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { data: features } = useFeatures();
  const has = (k: FeatureKey) => !features || features[k] !== false;
  const isAdmin = roles.includes("tenant_admin");
  const [moreOpen, setMoreOpen] = useState(false);

  const all: Item[] = variant === "admin"
    ? [
        { to: "/admin", icon: Building2, label: t("nav.tenants"), end: true },
        { to: "/admin/support", icon: Inbox, label: t("support.inboxNav") },
        { to: "/admin/landing", icon: LayoutTemplate, label: t("nav.landingCms") },
        { to: "/admin/branding", icon: Palette, label: t("branding.title") },
        { to: "/admin/documents", icon: FileText, label: t("documents.nav") },
          { to: "/admin/help", icon: FileText, label: t("help.title") },
      ]
    : isOfficerOnly(roles)
    ? [{ to: "/app/attendance-desk", icon: ClipboardCheck, label: t("desk.title") }]
    : [
        ...(canUseAttendanceDesk(roles, canManageAccounting) ? [{ to: "/app/attendance-desk", icon: ClipboardCheck, label: t("desk.title") }] : []),
        { to: "/app", icon: LayoutDashboard, label: t("nav.dashboard"), end: true },
        { to: "/app/visits", icon: LogInIcon, label: t("nav.visits") },
        { to: "/app/visits/history", icon: History, label: t("nav.visitsHistory") },
        ...(has("sessions") ? [{ to: "/app/sessions", icon: Calendar, label: t("nav.sessions") }] : []),
        ...(has("keys_management") ? [{ to: "/app/keys", icon: KeyRound, label: t("nav.keys") }] : []),
        { to: "/app/lockers", icon: LockKeyhole, label: t("nav.lockers") },
        ...(canManageAccounting && has("pos") ? [{ to: "/app/pos", icon: ShoppingCart, label: t("nav.pos") }] : []),
        ...(canViewAccounting ? [{ to: "/app/packages", icon: Package, label: t("nav.packages") }] : []),
        ...(canViewAccounting ? [{ to: "/app/memberships", icon: BadgeCheck, label: t("nav.memberships") }] : []),
        ...(canViewAccounting ? [{ to: "/app/products", icon: Boxes, label: t("nav.products") }] : []),
        { to: "/app/customers", icon: Users, label: t("nav.customers") },
        ...(canViewAccounting ? [{ to: "/app/payments", icon: Receipt, label: t("paymentsPage.title") }] : []),
        ...(canViewAccounting ? [{ to: "/app/shifts", icon: History, label: t("shifts.title") }] : []),
        ...(isAdmin || roles.includes("super_admin") ? [{ to: "/app/staff", icon: UserCog, label: t("nav.staff") }] : []),
        ...(canViewAccounting ? [{ to: "/app/expenses", icon: Receipt, label: t("nav.expenses") }] : []),
        ...(canViewAccounting && has("accounting") ? [{ to: "/app/accounting", icon: Calculator, label: t("nav.accounting") }] : []),
        ...(canManageAccounting && has("accounting") ? [{ to: "/app/partners", icon: Users, label: t("partners.title") }] : []),
        ...(canViewAccounting ? [{ to: "/app/wallet", icon: WalletIcon, label: t("nav.wallet") }] : []),
        ...(canViewAccounting ? [{ to: "/app/reports", icon: BarChart3, label: t("nav.reports") }] : []),
        ...(canViewAccounting && has("insights") ? [{ to: "/app/insights", icon: TrendingUp, label: t("nav.insights") }] : []),
        ...(isAdmin && has("announcements") ? [{ to: "/app/announcements", icon: Megaphone, label: t("nav.announcements") }] : []),
        ...(isAdmin ? [{ to: "/app/audit", icon: ScrollText, label: t("nav.audit") }] : []),
        { to: "/app/settings", icon: SettingsIcon, label: t("nav.settings") },
        ...(roles.includes("super_admin") ? [{ to: "/admin", icon: Building2, label: t("nav.tenants") }] : []),
      ];

  // Primary picks for the bar (max 4 + More)
  const primaryOrder = variant === "admin"
    ? ["/admin", "/admin/support", "/admin/branding", "/admin/documents"]
    : ["/app", "/app/visits", "/app/pos", "/app/customers"];
  const primary = primaryOrder
    .map((to) => all.find((i) => i.to === to))
    .filter(Boolean) as Item[];
  // pad with first available if too few
  for (const it of all) {
    if (primary.length >= 4) break;
    if (!primary.find((p) => p.to === it.to)) primary.push(it);
  }
  const primarySet = new Set(primary.map((i) => i.to));
  const overflow = all.filter((i) => !primarySet.has(i.to));

  const matches = (it: Item) =>
    it.end ? pathname === it.to : pathname === it.to || pathname.startsWith(it.to + "/");
  const activeTo = all.filter(matches)
    .reduce<string | null>((best, it) => (!best || it.to.length > best.length ? it.to : best), null);
  const isActive = (it: Item) => it.to === activeTo;

  const handleSignOut = async () => { await signOut(); navigate("/auth", { replace: true }); };

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/60 surface-glass"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid grid-cols-5 px-1 pt-1.5 pb-1">
        {primary.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end
                className={cn(
                  "mx-0.5 flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition-all",
                  active
                    ? "bg-[image:var(--gradient-primary)] text-primary-foreground shadow-glow"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className="h-5 w-5" />
                <span className="truncate max-w-[64px]">{item.label}</span>
              </NavLink>
            </li>
          );
        })}
        <li>
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button
                className="w-full flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                aria-label={t("sidebar.toggle")}
              >
                <MoreHorizontal className="h-5 w-5" />
                <span>{t("nav.more", { defaultValue: "More" })}</span>
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="h-[80vh] p-0">
              <SheetHeader className="px-4 pt-4">
                <SheetTitle>{t("nav.more", { defaultValue: "More" })}</SheetTitle>
              </SheetHeader>
              <ScrollArea className="h-[calc(80vh-3.5rem)] px-2 py-3">
                <ul className="grid grid-cols-3 gap-2">
                  {overflow.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          "flex flex-col items-center justify-center gap-1 rounded-lg border bg-background p-3 text-xs",
                          isActive(item) && "border-primary text-primary"
                        )}
                      >
                        <item.icon className="h-5 w-5" />
                        <span className="text-center leading-tight">{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                  <li>
                    <button
                      onClick={handleSignOut}
                      className="w-full flex flex-col items-center justify-center gap-1 rounded-lg border bg-background p-3 text-xs text-destructive"
                    >
                      <LogOut className="h-5 w-5" />
                      <span>{t("nav.signOut")}</span>
                    </button>
                  </li>
                </ul>
              </ScrollArea>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
