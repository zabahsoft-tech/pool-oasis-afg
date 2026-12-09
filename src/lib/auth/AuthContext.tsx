import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { clearAllPersistedCaches } from "@/lib/queryPersister";
import { accountingCapabilities } from "./accounting";
import { resolveAuthContext } from "./contextRefresh";
import i18n from '@/i18n';
import { setTenantCalendarPreferences } from '@/lib/dates/calendar';

export type AppRole = "super_admin" | "tenant_admin" | "receptionist" | "shopkeeper" | "attendance_officer" | "customer";
export type TenantStatus = "pending" | "active" | "suspended";
export type AccountingAccess = "none" | "view" | "manage";

export interface TenantInfo {
  id: string;
  name: string;
  status: TenantStatus;
  slug?: string | null;
  username?: string | null;
  logo_url?: string | null;
  brand_color?: string | null;
  phone?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  email?: string | null;
  locker_rental_price?: number;
  locker_price_week?: number;
  locker_price_month?: number;
  tenant_calendar_settings?: { en: string; fa: string; ps: string } | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  roles: AppRole[];
  tenant: TenantInfo | null;
  loading: boolean;
  impersonating: TenantInfo | null;
  accountActive: boolean;
  accountingAccess: AccountingAccess;
  canViewAccounting: boolean;
  canManageAccounting: boolean;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  viewAsTenant: (tenantId: string) => Promise<void>;
  stopViewingTenant: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [impersonating, setImpersonating] = useState<TenantInfo | null>(null);
  const [accountActive, setAccountActive] = useState(true);
  const [accountingAccess, setAccountingAccess] = useState<AccountingAccess>("none");
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();
  const previousAccess = useRef<string | null>(null);
  const applyCalendar = (t: TenantInfo | null) => {
    if (setTenantCalendarPreferences(t?.id ?? null, t?.tenant_calendar_settings)) i18n.emit('languageChanged', i18n.language);
  };

  const loadContext = async (uid: string | undefined) => {
    if (!uid) {
      applyCalendar(null);
      setRoles([]);
      setTenant(null);
      setImpersonating(null);
      setAccountActive(true);
      setAccountingAccess("none");
      return;
    }
    const [roleResult, profileResult] = await Promise.all([
      supabase.from("user_roles").select("role, tenant_id, accounting_access").eq("user_id", uid),
      supabase.from("profiles").select("active").eq("id", uid).maybeSingle(),
    ]);
    const resolved = resolveAuthContext(roleResult, profileResult);
    // A timed recheck can fail on a weak or offline connection. Keep the last
    // verified state rather than locking the user out and clearing their work.
    if (!resolved) return;
    const { roleRows, active, resolvedTenantId } = resolved;
    const fetchedRoles = roleRows.map((r) => r.role as AppRole);
    setRoles(fetchedRoles);
    const capabilities = accountingCapabilities(roleRows, resolvedTenantId, active);
    const signature = `${uid}:${resolvedTenantId}:${capabilities.access}:${active}`;
    if (previousAccess.current && previousAccess.current !== signature) {
      await qc.cancelQueries();
      qc.clear();
      await clearAllPersistedCaches();
    }
    previousAccess.current = signature;
    setAccountActive(active);
    setAccountingAccess(capabilities.access);

    let impTenant: TenantInfo | null = null;
    if (fetchedRoles.includes("super_admin")) {
      const { data: imp } = await supabase
        .from("super_admin_impersonations")
        .select("tenant_id")
        .eq("user_id", uid)
        .maybeSingle();
      if (imp?.tenant_id) {
        const { data: t } = await supabase
          .from("tenants")
          .select("id,name,status,slug,username,logo_url,brand_color,phone,city,address,website,email,locker_rental_price,locker_price_week,locker_price_month,tenant_calendar_settings(en,fa,ps)")
          .eq("id", imp.tenant_id)
          .maybeSingle();
        if (t) impTenant = { ...(t as any), status: t.status as TenantStatus };
      }
    }
    setImpersonating(impTenant);

    if (impTenant) {
      applyCalendar(impTenant);
      setTenant(impTenant);
      return;
    }

    const tenantId = roleRows?.find((r) => r.tenant_id)?.tenant_id;
    if (tenantId) {
      const { data: t } = await supabase
        .from("tenants")
        .select("id,name,status,slug,username,logo_url,brand_color,phone,city,address,website,email,locker_rental_price,locker_price_week,locker_price_month,tenant_calendar_settings(en,fa,ps)")
        .eq("id", tenantId)
        .maybeSingle();
      if (t) { applyCalendar(t as TenantInfo); setTenant({ ...(t as any), status: t.status as TenantStatus }); }
      else { applyCalendar(null); setTenant(null); }
    } else {
      applyCalendar(null);
      setTenant(null);
    }
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setTimeout(() => {
        loadContext(sess?.user.id).finally(() => setLoading(false));
      }, 0);
    });

    supabase.auth.getSession().then(({ data: { session: sess } }) => {
      setSession(sess);
      loadContext(sess?.user.id).finally(() => setLoading(false));
    });

    const clearIfNotRemembered = () => {
      try {
        if (localStorage.getItem("aquapool_remember_me") === "false") {
          for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && k.startsWith("sb-") && k.endsWith("-auth-token")) localStorage.removeItem(k);
          }
        }
      } catch {}
    };
    window.addEventListener("pagehide", clearIfNotRemembered);

    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("pagehide", clearIfNotRemembered);
    };
  }, []);

  useEffect(() => {
    const uid = session?.user.id;
    if (!uid) return;
    const recheck = () => { void loadContext(uid); };
    const timer = window.setInterval(recheck, 30_000);
    window.addEventListener("focus", recheck);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", recheck); };
  }, [session?.user.id]);

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    roles,
    tenant,
    impersonating,
    loading,
    accountActive,
    accountingAccess,
    canViewAccounting: accountActive && (roles.includes("super_admin") || accountingAccess !== "none"),
    canManageAccounting: accountActive && (roles.includes("super_admin") || accountingAccess === "manage"),
    signIn: async (email, password, rememberMe = true) => {
      try {
        localStorage.setItem("aquapool_remember_me", rememberMe ? "true" : "false");
      } catch {}
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      const { data: { user: signedInUser } } = await supabase.auth.getUser();
      if (signedInUser) {
        const { data: profile } = await supabase.from("profiles").select("active").eq("id", signedInUser.id).maybeSingle();
        if (profile?.active === false) {
          await supabase.auth.signOut();
          return { error: "account_inactive" };
        }
      }
      return { error: null };
    },
    signOut: async () => {
      await supabase.auth.signOut();
    },
    refresh: async () => {
      await loadContext(session?.user.id);
    },
    viewAsTenant: async (tenantId: string) => {
      const { error } = await (supabase.rpc as any)("set_impersonation", { _tenant_id: tenantId });
      if (error) throw error;
      await loadContext(session?.user.id);
    },
    stopViewingTenant: async () => {
      await (supabase.rpc as any)("clear_impersonation");
      await loadContext(session?.user.id);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
