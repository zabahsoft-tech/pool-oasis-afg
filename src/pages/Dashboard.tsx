import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/AuthContext";
import { Users, KeyRound, LogIn, BarChart3, UserCog, Activity, BadgeCheck, Clock, Wallet } from "lucide-react";

interface Stat {
  icon: any;
  label: string;
  value: number | string;
  tone: string;
}

export default function Dashboard() {
  const { t } = useTranslation();
  const { tenant } = useAuth();

  const { data } = useQuery({
    queryKey: ["dashboard", tenant?.id],
    queryFn: async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const inAWeek = new Date(Date.now() + 7 * 86400000).toISOString();

      await (supabase.rpc as any)("expire_stale_memberships");

      const [inside, available, occupied, todayVisits, customers, staff, recent, activeMem, expiring, revenue] = await Promise.all([
        supabase.from("visits").select("id", { count: "exact", head: true }).is("exit_time", null),
        supabase.from("pool_keys").select("id", { count: "exact", head: true }).eq("status", "available"),
        supabase.from("pool_keys").select("id", { count: "exact", head: true }).eq("status", "assigned"),
        supabase.from("visits").select("id", { count: "exact", head: true }).gte("entry_time", today.toISOString()),
        supabase.from("customers").select("id", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("user_roles").select("id", { count: "exact", head: true }),
        supabase
          .from("visits")
          .select("id, entry_time, exit_time, customers(full_name), pool_keys(key_code)")
          .order("entry_time", { ascending: false })
          .limit(10),
        supabase.from("memberships").select("id", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("memberships").select("id", { count: "exact", head: true }).eq("status", "active").not("expires_at", "is", null).lte("expires_at", inAWeek),
        (supabase.rpc as any)("today_revenue"),
      ]);
      return {
        inside: inside.count ?? 0,
        available: available.count ?? 0,
        occupied: occupied.count ?? 0,
        todayVisits: todayVisits.count ?? 0,
        customers: customers.count ?? 0,
        staff: staff.count ?? 0,
        activeMem: activeMem.count ?? 0,
        expiring: expiring.count ?? 0,
        revenue: (revenue?.data as number) ?? 0,
        recent: recent.data ?? [],
      };
    },
    enabled: !!tenant,
  });

  const stats: Stat[] = [
    { icon: LogIn, label: t("dashboard.insidePool"), value: data?.inside ?? "—", tone: "bg-blue-500/10 text-blue-600" },
    { icon: KeyRound, label: t("dashboard.availableKeys"), value: data?.available ?? "—", tone: "bg-emerald-500/10 text-emerald-600" },
    { icon: KeyRound, label: t("dashboard.occupiedKeys"), value: data?.occupied ?? "—", tone: "bg-amber-500/10 text-amber-600" },
    { icon: BarChart3, label: t("dashboard.todayVisits"), value: data?.todayVisits ?? "—", tone: "bg-violet-500/10 text-violet-600" },
    { icon: Users, label: t("dashboard.activeCustomers"), value: data?.customers ?? "—", tone: "bg-sky-500/10 text-sky-600" },
    { icon: UserCog, label: t("dashboard.staffCount"), value: data?.staff ?? "—", tone: "bg-rose-500/10 text-rose-600" },
    { icon: BadgeCheck, label: t("dashboard.activeMemberships"), value: data?.activeMem ?? "—", tone: "bg-indigo-500/10 text-indigo-600" },
    { icon: Clock, label: t("dashboard.expiringSoon"), value: data?.expiring ?? "—", tone: "bg-orange-500/10 text-orange-600" },
    { icon: Wallet, label: t("dashboard.todayRevenue"), value: data ? `${data.revenue} ؋` : "—", tone: "bg-teal-500/10 text-teal-600" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.title")}</h1>
        <p className="text-muted-foreground text-sm">{tenant?.name}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.tone}`}>
                <s.icon className="h-4 w-4" />
              </div>
              <div className="mt-3 text-2xl font-bold">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="h-4 w-4" /> {t("dashboard.recent")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!data?.recent.length ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {data.recent.map((v: any) => (
                <li key={v.id} className="py-2 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium">{v.customers?.full_name ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      {t("keys.code")}: {v.pool_keys?.key_code ?? "—"}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground text-end">
                    <div>{new Date(v.entry_time).toLocaleString()}</div>
                    {v.exit_time ? (
                      <div className="text-emerald-600">↩ {new Date(v.exit_time).toLocaleTimeString()}</div>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-blue-500/10 text-blue-600 px-2 py-0.5 text-xs font-medium">
                        {t("visits.currentInside")}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
