import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RefreshCw, Database, Activity, HardDrive, Users, ShieldAlert, Clock, Info } from "lucide-react";
import { MaintenanceCard } from "@/components/admin/MaintenanceCard";

type Snapshot = {
  checked_at: string;
  database: {
    max_connections: number;
    connections_total: number;
    connections_active: number;
    connections_idle: number;
    connections_idle_in_tx: number;
    connections_waiting: number;
    long_running_count: number;
    long_running_top: Array<{ pid: number; duration_seconds: number; state: string; wait_event: string | null; query: string }>;
    blocking_locks: number;
    db_size_bytes: number;
    wal_size_bytes: number | null;
    cache_hit_ratio: number | null;
    deadlocks: number;
    rolled_back_tx: number;
    committed_tx: number;
    tuples_returned: number;
    uptime_seconds: number;
  };
  auth: { users: number | null };
  storage: { objects: number | null; buckets: number | null };
  platform: {
    tenants_total: number;
    tenants_active: number;
    tenants_suspended: number;
    tenants_pending: number;
    customers_total: number;
    visits_24h: number;
    sales_24h: number;
    revenue_24h: number;
    open_shifts: number;
  };
  latest_migration: { version: string; name: string; inserted_at: string } | null;
};

function fmtBytes(b: number | null | undefined) {
  if (b == null) return "—";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0; let v = b;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v < 10 && i > 0 ? 2 : 0)} ${u[i]}`;
}

function fmtUptime(s: number) {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  if (d > 0) return `${d}d ${h}h`;
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${m}m`;
}

function Metric({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "ok" | "warn" | "bad" }) {
  const toneCls = tone === "bad" ? "text-rose-600" : tone === "warn" ? "text-amber-600" : "";
  return (
    <div className="space-y-1">
      <div className="text-xs text-muted-foreground flex items-center gap-1">
        {label}
        {hint && (
          <TooltipProvider><Tooltip><TooltipTrigger asChild>
            <Info className="h-3 w-3 opacity-60" />
          </TooltipTrigger><TooltipContent className="max-w-[260px] text-xs">{hint}</TooltipContent></Tooltip></TooltipProvider>
        )}
      </div>
      <div className={`text-lg font-semibold ${toneCls}`}>{value}</div>
    </div>
  );
}

export function PlatformHealthTab() {
  const { t } = useTranslation();
  const { data, isFetching, refetch, error, dataUpdatedAt } = useQuery<{ snap: Snapshot; rttMs: number }>({
    queryKey: ["system-health"],
    queryFn: async () => {
      const t0 = performance.now();
      const { data, error } = await (supabase.rpc as any)("platform_health_snapshot");
      if (error) throw error;
      return { snap: data as Snapshot, rttMs: Math.round(performance.now() - t0) };
    },
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const snap = data?.snap;
  const db = snap?.database;
  const connPct = db ? Math.min(100, (db.connections_total / Math.max(1, db.max_connections)) * 100) : 0;

  let overall: "ok" | "warn" | "bad" = "ok";
  if (error) overall = "bad";
  else if (db) {
    if (connPct > 80 || db.long_running_count > 0 || (db.cache_hit_ratio ?? 100) < 95 || db.blocking_locks > 0) overall = "warn";
    if (connPct > 95 || db.blocking_locks > 3) overall = "bad";
  }

  const statusBadge = error
    ? <Badge className="bg-rose-500/10 text-rose-600">{t("health.down", "Down")}</Badge>
    : overall === "bad"
      ? <Badge className="bg-rose-500/10 text-rose-600">{t("health.degraded", "Degraded")}</Badge>
      : overall === "warn"
        ? <Badge className="bg-amber-500/10 text-amber-600">{t("health.warn", "Watch")}</Badge>
        : <Badge className="bg-emerald-500/10 text-emerald-600">{t("health.ok", "Healthy")}</Badge>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Activity className="h-5 w-5" />
          <div>
            <div className="text-sm font-semibold flex items-center gap-2">
              {t("health.title", "Platform health")} {statusBadge}
            </div>
            <div className="text-xs text-muted-foreground">
              {dataUpdatedAt
                ? `${t("health.lastChecked", "Last checked")}: ${new Date(dataUpdatedAt).toLocaleTimeString()} · ${data?.rttMs ?? 0} ms`
                : "—"}
            </div>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 me-2 ${isFetching ? "animate-spin" : ""}`} />
          {t("common.refresh", "Refresh")}
        </Button>
      </div>

      <MaintenanceCard />



      {error && (
        <Card>
          <CardContent className="p-4 text-sm text-rose-600">
            {t("health.error", "Could not reach the database")}: {(error as Error).message}
          </CardContent>
        </Card>
      )}

      {snap && db && (
        <>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Database className="h-4 w-4" />{t("health.database", "Database")}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="text-xs text-muted-foreground">
                    {t("health.connections", "Connections")}: {db.connections_total} / {db.max_connections}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {db.connections_active} active · {db.connections_idle} idle · {db.connections_idle_in_tx} idle-in-tx · {db.connections_waiting} waiting
                  </div>
                </div>
                <Progress value={connPct} className={connPct > 80 ? "[&>div]:bg-rose-500" : connPct > 60 ? "[&>div]:bg-amber-500" : ""} />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Metric label={t("health.dbSize", "Database size")}
                  value={fmtBytes(db.db_size_bytes)}
                  hint="Total bytes used on disk by this database." />
                <Metric label={t("health.walSize", "WAL size")}
                  value={fmtBytes(db.wal_size_bytes)}
                  tone={db.wal_size_bytes && db.wal_size_bytes > 2 * 1024 ** 3 ? "warn" : "ok"}
                  hint="Postgres write-ahead log. Large WAL usually means a long-running transaction or stalled replication." />
                <Metric label={t("health.cacheHit", "Cache hit ratio")}
                  value={db.cache_hit_ratio != null ? `${db.cache_hit_ratio}%` : "—"}
                  tone={(db.cache_hit_ratio ?? 100) < 95 ? "warn" : "ok"}
                  hint="Share of reads served from memory. Should stay above 99%." />
                <Metric label={t("health.uptime", "DB uptime")}
                  value={fmtUptime(db.uptime_seconds)}
                  hint="Time since statistics were last reset (usually since boot)." />
                <Metric label={t("health.longRunning", "Long-running queries")}
                  value={db.long_running_count}
                  tone={db.long_running_count > 0 ? "warn" : "ok"}
                  hint="Active queries running for more than 30 seconds." />
                <Metric label={t("health.blockingLocks", "Blocking locks")}
                  value={db.blocking_locks}
                  tone={db.blocking_locks > 0 ? "bad" : "ok"}
                  hint="Queries currently blocked by another query's lock." />
                <Metric label={t("health.deadlocks", "Deadlocks")}
                  value={db.deadlocks}
                  tone={db.deadlocks > 0 ? "warn" : "ok"}
                  hint="Cumulative deadlocks since boot. A small non-zero number can be normal." />
                <Metric label={t("health.rollbacks", "Rolled-back tx")}
                  value={db.rolled_back_tx.toLocaleString()}
                  hint="Cumulative transactions that failed and rolled back since boot." />
              </div>

              {db.long_running_top.length > 0 && (
                <div className="rounded border bg-muted/30 p-3 space-y-2">
                  <div className="text-xs font-medium flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {t("health.topLong", "Top long-running queries")}
                  </div>
                  {db.long_running_top.map((q) => (
                    <div key={q.pid} className="text-xs font-mono break-all">
                      <span className="text-amber-600">{q.duration_seconds}s</span>
                      <span className="text-muted-foreground"> · pid {q.pid} · {q.state}{q.wait_event ? ` · ${q.wait_event}` : ""}</span>
                      <div className="opacity-80">{q.query}</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" />{t("health.authStorage", "Auth & Storage")}</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                <Metric label={t("health.authUsers", "Auth users")} value={snap.auth.users?.toLocaleString() ?? "—"} />
                <Metric label={t("health.buckets", "Storage buckets")} value={snap.storage.buckets ?? "—"} />
                <Metric label={t("health.objects", "Storage files")} value={snap.storage.objects?.toLocaleString() ?? "—"} />
                <Metric label={t("health.rtt", "API round-trip")} value={`${data?.rttMs ?? 0} ms`} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><HardDrive className="h-4 w-4" />{t("health.platform", "Platform (24h)")}</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                <Metric label={t("health.tenants", "Tenants")}
                  value={`${snap.platform.tenants_active} / ${snap.platform.tenants_total}`}
                  hint="Active / total. Suspended and pending are excluded from the numerator." />
                <Metric label={t("health.suspended", "Suspended")} value={snap.platform.tenants_suspended} tone={snap.platform.tenants_suspended > 0 ? "warn" : "ok"} />
                <Metric label={t("health.visits24", "Visits 24h")} value={snap.platform.visits_24h.toLocaleString()} />
                <Metric label={t("health.sales24", "Sales 24h")} value={snap.platform.sales_24h.toLocaleString()} />
                <Metric label={t("health.revenue24", "Revenue 24h")} value={snap.platform.revenue_24h.toLocaleString()} />
                <Metric label={t("health.openShifts", "Open shifts")} value={snap.platform.open_shifts} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><ShieldAlert className="h-4 w-4" />{t("health.migrations", "Migrations")}</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {snap.latest_migration ? (
                  <>
                    <div className="text-xs text-muted-foreground">{t("health.latestMigration", "Latest")}</div>
                    <div className="font-mono text-xs break-all">{snap.latest_migration.name || snap.latest_migration.version}</div>
                    <div className="text-xs text-muted-foreground">{snap.latest_migration.version}</div>
                  </>
                ) : <div className="text-muted-foreground text-xs">—</div>}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
