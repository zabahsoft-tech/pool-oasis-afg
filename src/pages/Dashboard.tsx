import { appDateTime , calendarFor } from '@/lib/dates/calendar';
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/AuthContext";
import { GettingStarted } from "@/components/onboarding/GettingStarted";
import { CashOnHandCard } from "@/components/accounts/CashOnHandCard";
import { Users, KeyRound, LogIn, BarChart3, UserCog, Activity, BadgeCheck, Clock, Wallet, Receipt, TrendingUp, AlertTriangle, Calendar } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { ChartState } from "@/components/charts/ChartStates";
import { MoneyTooltip } from "@/components/charts/MoneyTooltip";
import { buildRevenueTrend, hasChartValues } from "@/lib/charts/trend";

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const { tenant, canViewAccounting } = useAuth();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["dashboard", tenant?.id, canViewAccounting, i18n.language, calendarFor(i18n.language)],
    queryFn: async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const inAWeek = new Date(Date.now() + 7 * 86400000).toISOString();
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();
      const since14 = new Date(Date.now() - 13 * 86400000);
      since14.setHours(0, 0, 0, 0);

      await (supabase.rpc as any)("expire_stale_memberships");

      const [
        inside, available, occupied, todayVisits, customers, staff, recent,
        activeMem, expiring, revenue, mtdSales, mtdExpenses, products, salesTrend, reservations,
      ] = await Promise.all([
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
        canViewAccounting
          ? supabase.from("sales").select("total").eq("status", "completed").gte("created_at", today.toISOString())
          : Promise.resolve({ data: [] as any[] }),
        canViewAccounting
          ? supabase.from("sales").select("total").eq("status", "completed").gte("created_at", monthStart)
          : Promise.resolve({ data: [] as any[] }),
        canViewAccounting
          ? (supabase as any).from("expenses").select("amount").gte("paid_at", monthStart)
          : Promise.resolve({ data: [] as any[] }),
        supabase.from("products").select("id, name, stock_qty, low_stock_threshold").not("stock_qty", "is", null),
        canViewAccounting
          ? supabase.from("sales").select("total, created_at").eq("status", "completed").gte("created_at", since14.toISOString())
          : Promise.resolve({ data: [] as any[] }),
        (supabase as any).from("reservations").select("status").gte("created_at", today.toISOString()),
      ]);

      const mtdRev = (mtdSales.data ?? []).reduce((s: number, x: any) => s + x.total, 0);
      const mtdExp = (mtdExpenses.data ?? []).reduce((s: number, x: any) => s + x.amount, 0);
      const lowStock = (products.data ?? []).filter((p: any) =>
        p.low_stock_threshold && p.stock_qty <= p.low_stock_threshold,
      );
      const resRows = reservations.data ?? [];
      const todayReservations = resRows.length;
      const checkedIn = resRows.filter((r: any) => r.status === "checked_in").length;

      const trend = buildRevenueTrend((salesTrend.data ?? []) as any, since14, 14, i18n.language);

      return {
        inside: inside.count ?? 0,
        available: available.count ?? 0,
        occupied: occupied.count ?? 0,
        todayVisits: todayVisits.count ?? 0,
        customers: customers.count ?? 0,
        staff: staff.count ?? 0,
        activeMem: activeMem.count ?? 0,
        expiring: expiring.count ?? 0,
        revenue: (revenue?.data ?? []).reduce((sum: number, sale: any) => sum + sale.total, 0),
        mtdRev, mtdExp, mtdNet: mtdRev - mtdExp,
        lowStock,
        trend,
        trendError: Boolean((salesTrend as any).error),
        todayReservations, checkedIn,
        recent: recent.data ?? [],
      };
    },
    enabled: !!tenant,
  });

  const stats = [
    { icon: LogIn, label: t("dashboard.insidePool"), value: data?.inside ?? "—", tone: "bg-blue-500/10 text-blue-600" },
    { icon: KeyRound, label: t("dashboard.availableKeys"), value: data?.available ?? "—", tone: "bg-emerald-500/10 text-emerald-600" },
    { icon: KeyRound, label: t("dashboard.occupiedKeys"), value: data?.occupied ?? "—", tone: "bg-amber-500/10 text-amber-600" },
    { icon: BarChart3, label: t("dashboard.todayVisits"), value: data?.todayVisits ?? "—", tone: "bg-violet-500/10 text-violet-600" },
    { icon: Users, label: t("dashboard.activeCustomers"), value: data?.customers ?? "—", tone: "bg-sky-500/10 text-sky-600" },
    { icon: UserCog, label: t("dashboard.staffCount"), value: data?.staff ?? "—", tone: "bg-rose-500/10 text-rose-600" },
    { icon: BadgeCheck, label: t("dashboard.activeMemberships"), value: data?.activeMem ?? "—", tone: "bg-indigo-500/10 text-indigo-600" },
    { icon: Clock, label: t("dashboard.expiringSoon"), value: data?.expiring ?? "—", tone: "bg-orange-500/10 text-orange-600" },
    { icon: Wallet, label: t("dashboard.todayRevenue"), value: data ? `${data.revenue} ؋` : "—", tone: "bg-teal-500/10 text-teal-600", finance: true },
    { icon: TrendingUp, label: t("dashboard.mtdRevenue"), value: data ? `${data.mtdRev} ؋` : "—", tone: "bg-emerald-500/10 text-emerald-600", finance: true },
    { icon: Receipt, label: t("dashboard.mtdExpenses"), value: data ? `${data.mtdExp} ؋` : "—", tone: "bg-rose-500/10 text-rose-600", finance: true },
    { icon: Wallet, label: t("dashboard.mtdNet"), value: data ? `${data.mtdNet} ؋` : "—", tone: "bg-primary/10 text-primary", finance: true },
    { icon: Calendar, label: t("dashboard.reservationsToday"),
      value: data ? `${data.checkedIn}/${data.todayReservations}` : "—",
      tone: "bg-fuchsia-500/10 text-fuchsia-600" },
  ];

  const visibleStats = stats.filter((stat) => !stat.finance || canViewAccounting);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.title")}</h1>
        <p className="text-muted-foreground text-sm">{tenant?.name}</p>
      </div>

      <GettingStarted />
      {canViewAccounting && <CashOnHandCard />}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {visibleStats.map((s) => (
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

      <div className="grid lg:grid-cols-3 gap-4">
        {canViewAccounting && (
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div><CardTitle className="text-base">{t("dashboard.revenueTrend")}</CardTitle><p className="mt-1 text-xs text-muted-foreground">{t("charts.dailyRevenue")}</p></div>
              <bdi className="text-sm font-semibold">{(data?.trend ?? []).reduce((sum, point) => sum + point.v, 0).toLocaleString(i18n.language)} AFN</bdi>
            </CardHeader>
            <CardContent>
              <ChartState
                loading={isLoading}
                error={isError || data?.trendError}
                empty={!!data && !data.trendError && !hasChartValues(data.trend, ["v"])}
                onRetry={() => refetch()}
                className="h-64"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.trend ?? []} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashboardRevenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} minTickGap={24} />
                    <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(value) => Number(value).toLocaleString(i18n.language, { notation: "compact" })} />
                    <Tooltip content={<MoneyTooltip />} cursor={{ stroke: "var(--border)" }} />
                    <Area name={t("charts.revenue")} type="monotone" dataKey="v" stroke="var(--primary)" strokeWidth={2.5} fill="url(#dashboardRevenueFill)" dot={false} activeDot={{ r: 4, fill: "var(--background)", stroke: "var(--primary)", strokeWidth: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartState>
            </CardContent>
          </Card>
        )}

        <Card className={canViewAccounting ? undefined : "lg:col-span-3"}>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-500" /> {t("dashboard.attention")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Link to="/app/memberships" className="flex items-center justify-between py-1 hover:underline">
              <span>{t("dashboard.expiringSoon")}</span>
              <span className="font-semibold">{data?.expiring ?? 0}</span>
            </Link>
            <Link to="/app/products" className="flex items-center justify-between py-1 hover:underline">
              <span>{t("dashboard.lowStock")}</span>
              <span className="font-semibold">{data?.lowStock.length ?? 0}</span>
            </Link>
            {data?.lowStock.slice(0, 4).map((p: any) => (
              <div key={p.id} className="text-xs text-muted-foreground flex justify-between">
                <span>· {p.name}</span><span>{p.stock_qty}</span>
              </div>
            ))}
          </CardContent>
        </Card>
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
                    <div>{appDateTime(new Date(v.entry_time))}</div>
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
