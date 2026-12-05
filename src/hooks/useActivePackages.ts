import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Package ids the customer already owns and can still use (not expired, entries left), with their end date. */
export function useActivePackages(customerId?: string | null) {
  return useQuery({
    queryKey: ["customer-active-packages", customerId],
    enabled: !!customerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("memberships")
        .select("package_id, expires_at, entries_total, entries_used")
        .eq("customer_id", customerId!)
        .eq("status", "active");
      if (error) throw error;
      const now = Date.now();
      const map = new Map<string, string | null>();
      for (const m of data ?? []) {
        const live = (!m.expires_at || new Date(m.expires_at).getTime() > now) &&
          (m.entries_total == null || m.entries_used < m.entries_total);
        if (live) map.set(m.package_id, m.expires_at);
      }
      return map;
    },
  });
}
