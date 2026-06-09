import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";

/** Unread count for the current side. Tenant admin → unread_tenant for their thread; super admin → sum across threads. */
export function useSupportUnread(): number {
  const { roles, tenant } = useAuth();
  const isSuper = roles.includes("super_admin");
  const isTenantAdmin = roles.includes("tenant_admin");
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isSuper && !(isTenantAdmin && tenant?.id)) { setCount(0); return; }
    let cancelled = false;

    const load = async () => {
      if (isSuper) {
        const { data } = await supabase.from("support_threads").select("unread_super");
        if (cancelled) return;
        setCount(((data as any) ?? []).reduce((s: number, r: any) => s + (r.unread_super ?? 0), 0));
      } else if (isTenantAdmin && tenant?.id) {
        const { data } = await supabase
          .from("support_threads").select("unread_tenant").eq("tenant_id", tenant.id).maybeSingle();
        if (cancelled) return;
        setCount((data as any)?.unread_tenant ?? 0);
      }
    };

    load();
    const ch = supabase
      .channel("support_unread")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_threads" }, () => load())
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [isSuper, isTenantAdmin, tenant?.id]);

  return count;
}
