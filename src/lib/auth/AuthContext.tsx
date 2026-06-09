import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";

export type AppRole = "super_admin" | "tenant_admin" | "receptionist" | "shopkeeper" | "customer";
export type TenantStatus = "pending" | "active" | "suspended";

export interface TenantInfo {
  id: string;
  name: string;
  status: TenantStatus;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  roles: AppRole[];
  tenant: TenantInfo | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const loadContext = async (uid: string | undefined) => {
    if (!uid) {
      setRoles([]);
      setTenant(null);
      return;
    }
    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("role, tenant_id")
      .eq("user_id", uid);
    const fetchedRoles = (roleRows ?? []).map((r) => r.role as AppRole);
    setRoles(fetchedRoles);
    const tenantId = roleRows?.find((r) => r.tenant_id)?.tenant_id;
    if (tenantId) {
      const { data: t } = await supabase
        .from("tenants")
        .select("id,name,status")
        .eq("id", tenantId)
        .maybeSingle();
      if (t) setTenant({ id: t.id, name: t.name, status: t.status as TenantStatus });
      else setTenant(null);
    } else {
      setTenant(null);
    }
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      // Defer to avoid deadlocks (Supabase guidance).
      setTimeout(() => {
        loadContext(sess?.user.id).finally(() => setLoading(false));
      }, 0);
    });

    supabase.auth.getSession().then(({ data: { session: sess } }) => {
      setSession(sess);
      loadContext(sess?.user.id).finally(() => setLoading(false));
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    roles,
    tenant,
    loading,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error?.message ?? null };
    },
    signOut: async () => {
      await supabase.auth.signOut();
    },
    refresh: async () => {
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
