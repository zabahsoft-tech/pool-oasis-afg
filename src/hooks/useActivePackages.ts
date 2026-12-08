import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usableMembership } from "@/lib/customers/membershipRules";

/** Package ids the customer already owns and can still use (not expired, entries left), with their end date. */
export function useActivePackages(customerId?: string | null) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!customerId) return;
    const channel = supabase.channel(`active-memberships-${customerId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "memberships", filter: `customer_id=eq.${customerId}` }, () => qc.invalidateQueries({ queryKey: ["customer-active-packages", customerId] })).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [customerId, qc]);
  return useQuery({
    queryKey: ["customer-active-packages", customerId],
    enabled: !!customerId,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 15000,
    queryFn: async () => {
      if (!customerId) return new Map<string, string | null>();
      const { data, error } = await supabase
        .from("memberships")
        .select("package_id, expires_at, entries_total, entries_used")
        .eq("customer_id", customerId)
        .eq("status", "active");
      if (error) throw error;
      const now = Date.now();
      const map = new Map<string, string | null>();
      for (const m of data ?? []) {
        const live = usableMembership(m, now);
        if (live) map.set(m.package_id, m.expires_at);
      }
      return map;
    },
  });
}
