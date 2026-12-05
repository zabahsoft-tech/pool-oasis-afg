import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth/AuthContext";

interface Props {
  customerId: string;
  size?: "sm" | "md";
}

export function MembershipBadge({ customerId, size = "sm" }: Props) {
  const { t } = useTranslation();
  const { canViewAccounting, roles } = useAuth();
  const allowed = canViewAccounting || roles.includes("customer");
  const { data } = useQuery({
    queryKey: ["active-membership", customerId, "badge"],
    queryFn: async () => {
      const { data: m } = await (supabase.rpc as any)("active_membership_for", {
        _customer_id: customerId,
      });
      if (!m || !m.id) return null;
      const { data: pkg } = await supabase
        .from("packages")
        .select("name, color, type")
        .eq("id", m.package_id)
        .maybeSingle();
      return { m, pkg };
    },
    staleTime: 30_000,
    enabled: allowed,
  });

  if (!allowed) return null;

  const padding = size === "md" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs";

  if (!data || !(data as any).m) {
    return (
      <span className={`inline-flex items-center rounded-full bg-muted text-muted-foreground font-medium ${padding}`}>
        {t("memberships.walkIn")}
      </span>
    );
  }

  const { m, pkg } = data;
  const remaining =
    m.entries_total != null
      ? `${m.entries_total - m.entries_used} ${t("memberships.left")}`
      : m.expires_at
      ? `${Math.max(0, Math.ceil((new Date(m.expires_at).getTime() - Date.now()) / 86400000))}${t("memberships.dShort")}`
      : "∞";

  const color = pkg?.color ?? "#3b82f6";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${padding}`}
      style={{ backgroundColor: `${color}1f`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span className="truncate max-w-[140px]">{pkg?.name ?? "—"}</span>
      <span className="opacity-70">· {remaining}</span>
    </span>
  );
}
