import { appDate } from '@/lib/dates/calendar';
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Archive,
  CalendarClock,
  ChevronRight,
  CircleDollarSign,
  Eye,
  KeyRound,
  LayoutGrid,
  List,
  Plus,
  Radio,
  Search,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  isRentalExpiring,
  rentalDurationDays,
  rentalPhase,
  rentalStatusKey,
  type Locker,
  type LockerRental,
} from "@/lib/lockers/rentals";
import { LockerRentalDialog } from "@/components/lockers/LockerRentalDialog";
import { LockerFormDialog } from "@/components/lockers/LockerFormDialog";
import { LockerDetailsDialog } from "@/components/lockers/LockerDetailsDialog";
import { LockerPaymentDialog } from "@/components/lockers/LockerPaymentDialog";
import { LockerPriceDialog } from "@/components/lockers/LockerPriceDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const ZONES = ["all", "male", "female", "family", "other"] as const;
const LOCKER_FILTERS = ["all", "available", "rented", "expiring", "due", "maintenance", "out_of_order"] as const;
const HISTORY_FILTERS = ["all", "current", "due", "paid", "closed"] as const;

function MetricCard({ label, value, hint, icon: Icon }: { label: string; value: number; hint: string; icon: typeof Archive }) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="relative p-4 sm:p-5">
        <div className="absolute -end-3 -top-3 h-20 w-20 rounded-full bg-primary/5" />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">{value.toLocaleString()}</p>
            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">{hint}</p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Lockers() {
  const { t, i18n } = useTranslation();
  const { tenant, roles, canManageAccounting, refresh } = useAuth();
  const qc = useQueryClient();
  const canManageRentals = roles.includes("tenant_admin") || roles.includes("receptionist");
  const canEditLockers = roles.includes("tenant_admin");
  const [live, setLive] = useState(false);
  const [view, setView] = useState("map");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof LOCKER_FILTERS)[number]>("all");
  const [zoneFilter, setZoneFilter] = useState<(typeof ZONES)[number]>("all");
  const [historyFilter, setHistoryFilter] = useState<(typeof HISTORY_FILTERS)[number]>("all");
  const [rentalOpen, setRentalOpen] = useState(false);
  const [preselectedLockerId, setPreselectedLockerId] = useState<string | null>(null);
  const [editingRental, setEditingRental] = useState<LockerRental | null>(null);
  const [detailsLockerId, setDetailsLockerId] = useState<string | null>(null);
  const [lockerFormOpen, setLockerFormOpen] = useState(false);
  const [editingLocker, setEditingLocker] = useState<Locker | null>(null);
  const [paymentRental, setPaymentRental] = useState<LockerRental | null>(null);
  const [priceOpen, setPriceOpen] = useState(false);
  const rates = { day: tenant?.locker_rental_price ?? 0, week: tenant?.locker_price_week ?? 0, month: tenant?.locker_price_month ?? 0 };

  const { data: lockers = [], isLoading: lockersLoading, isError: lockersError, refetch: refetchLockers } = useQuery({
    queryKey: ["lockers", tenant?.id],
    enabled: !!tenant,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("lockers").select("*").order("code");
      if (error) throw error;
      return (data ?? []) as Locker[];
    },
    refetchInterval: live ? false : 30_000,
  });

  const { data: rentals = [], isLoading: rentalsLoading, isError: rentalsError } = useQuery({
    queryKey: ["locker-rentals", tenant?.id],
    enabled: !!tenant,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("locker_rentals")
        .select("*, customers(id, full_name, member_code, phone), lockers(id, code, zone)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as LockerRental[];
    },
    refetchInterval: live ? false : 30_000,
  });

  useEffect(() => {
    if (!tenant?.id || !canManageRentals) return;
    let active = true;
    (supabase.rpc as any)("refresh_locker_rentals").then(({ error }: any) => {
      if (!active || error) return;
      qc.invalidateQueries({ queryKey: ["lockers", tenant.id] });
      qc.invalidateQueries({ queryKey: ["locker-rentals", tenant.id] });
    });
    return () => { active = false; };
  }, [tenant?.id, canManageRentals, qc]);

  useEffect(() => {
    if (!tenant?.id) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        qc.invalidateQueries({ queryKey: ["lockers", tenant.id] });
        qc.invalidateQueries({ queryKey: ["locker-rentals", tenant.id] });
      }, 200);
    };
    let channel = supabase.channel(`lockers-live-${Math.random().toString(36).slice(2)}`);
    for (const table of ["lockers", "locker_rentals"]) {
      for (const event of ["INSERT", "UPDATE"] as const) {
        channel = channel.on("postgres_changes" as any, { event, schema: "public", table, filter: `tenant_id=eq.${tenant.id}` }, refresh);
      }
    }
    channel.subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
      setLive(false);
    };
  }, [tenant?.id, qc]);

  const activeRentals = useMemo(() => rentals.filter((r) => r.status === "active"), [rentals]);
  const activeByLocker = useMemo(() => new Map(activeRentals.map((r) => [r.locker_id, r])), [activeRentals]);
  const detailsLocker = lockers.find((l) => l.id === detailsLockerId) ?? null;
  const detailsRental = detailsLockerId ? activeByLocker.get(detailsLockerId) ?? null : null;

  const availableCount = lockers.filter((l) => l.status === "available" && !activeByLocker.has(l.id)).length;
  const expiringCount = activeRentals.filter((r) => isRentalExpiring(r)).length;
  const dueCount = activeRentals.filter((r) => r.payment_status === "due" && r.price > 0).length;

  const filteredLockers = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return lockers.filter((locker) => {
      const rental = activeByLocker.get(locker.id);
      const matchesSearch = !q || [locker.code, rental?.customers?.full_name ?? "", rental?.customers?.member_code ?? "", rental?.customers?.phone ?? ""]
        .some((value) => value.toLocaleLowerCase().includes(q));
      const matchesZone = zoneFilter === "all" || locker.zone === zoneFilter;
      let matchesStatus = true;
      if (statusFilter === "available") matchesStatus = locker.status === "available" && !rental;
      if (statusFilter === "rented") matchesStatus = !!rental;
      if (statusFilter === "expiring") matchesStatus = !!rental && isRentalExpiring(rental);
      if (statusFilter === "due") matchesStatus = rental?.payment_status === "due" && rental.price > 0;
      if (statusFilter === "maintenance" || statusFilter === "out_of_order") matchesStatus = locker.status === statusFilter;
      return matchesSearch && matchesZone && matchesStatus;
    }).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [lockers, activeByLocker, search, statusFilter, zoneFilter]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return rentals.filter((rental) => {
      const matchesSearch = !q || [rental.lockers?.code ?? "", rental.customers?.full_name ?? "", rental.customers?.member_code ?? "", rental.customers?.phone ?? ""]
        .some((value) => value.toLocaleLowerCase().includes(q));
      let matchesFilter = true;
      if (historyFilter === "current") matchesFilter = rental.status === "active";
      if (historyFilter === "due") matchesFilter = rental.payment_status === "due" && rental.price > 0;
      if (historyFilter === "paid") matchesFilter = rental.payment_status === "paid";
      if (historyFilter === "closed") matchesFilter = rental.status !== "active";
      return matchesSearch && matchesFilter;
    });
  }, [rentals, search, historyFilter]);

  const openNewRental = (lockerId: string | null = null) => {
    setDetailsLockerId(null);
    setEditingRental(null);
    setPreselectedLockerId(lockerId);
    setRentalOpen(true);
  };
  const openNewLocker = () => {
    setDetailsLockerId(null);
    setEditingLocker(null);
    setLockerFormOpen(true);
  };
  const openEditRental = () => {
    if (!detailsRental) return;
    setDetailsLockerId(null);
    setEditingRental(detailsRental);
    setPreselectedLockerId(detailsRental.locker_id);
    setRentalOpen(true);
  };
  const openEditLocker = () => {
    if (!detailsLocker) return;
    setDetailsLockerId(null);
    setEditingLocker(detailsLocker);
    setLockerFormOpen(true);
  };
  const openPayment = () => {
    if (!detailsRental) return;
    setDetailsLockerId(null);
    setPaymentRental(detailsRental);
  };
  const formatDate = (value: string) => appDate(new Date(`${value}T12:00:00`), i18n.language, { year: "numeric", month: "short", day: "numeric" });
  const loading = lockersLoading || rentalsLoading;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("lockers.title")}</h1>
            <Badge variant="outline" className="gap-1.5 font-normal">
              <Radio className={cn("h-3 w-3", live && "animate-pulse text-primary")} />{t(live ? "lockers.live" : "lockers.autoRefresh")}
            </Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">{t("lockers.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEditLockers && <Button variant="outline" onClick={openNewLocker}><Plus className="h-4 w-4 me-2" />{t("lockers.new")}</Button>}
          {canManageRentals && <Button onClick={() => openNewRental()} disabled={!lockers.some((l) => l.status === "available")}><KeyRound className="h-4 w-4 me-2" />{t("lockers.assignRental")}</Button>}
        </div>
      </div>

      <Card className="border-primary/15 bg-primary/[0.03]">
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><CircleDollarSign className="h-5 w-5" /></div>
            <div>
              <h2 className="text-sm font-semibold">{t("lockers.standardPrice")}</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("lockers.standardPriceHint")}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div className="grid grid-cols-3 gap-2">
              {(["day", "week", "month"] as const).map((k) => (
                <div key={k} className="rounded-lg border bg-background px-3 py-2 text-center">
                  <p className="text-base font-bold"><bdi>{rates[k].toLocaleString()} AFN</bdi></p>
                  <p className="text-xs text-muted-foreground">{t(`lockers.per_${k}`)}</p>
                </div>
              ))}
            </div>
            {canEditLockers && <Button variant="outline" size="sm" onClick={() => setPriceOpen(true)}>{t("lockers.setStandardPrice")}</Button>}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <MetricCard label={t("lockers.availableNow")} value={availableCount} hint={t("lockers.availableHint")} icon={Archive} />
          <MetricCard label={t("lockers.activeRentals")} value={activeRentals.length} hint={t("lockers.activeHint")} icon={KeyRound} />
          <MetricCard label={t("lockers.expiringSoon")} value={expiringCount} hint={t("lockers.expiringHint")} icon={CalendarClock} />
          <MetricCard label={t("lockers.paymentsDue")} value={dueCount} hint={t("lockers.paymentsDueHint")} icon={CircleDollarSign} />
        </div>
      )}

      <Tabs value={view} onValueChange={setView}>
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <TabsList className="grid w-full grid-cols-2 md:w-auto">
              <TabsTrigger value="map" className="gap-2"><LayoutGrid className="h-4 w-4" />{t("lockers.grid")}</TabsTrigger>
              <TabsTrigger value="history" className="gap-2"><List className="h-4 w-4" />{t("lockers.history")}</TabsTrigger>
            </TabsList>
            <div className="relative min-w-0 flex-1">
              <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="ps-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t(view === "map" ? "lockers.searchLockers" : "lockers.searchHistory")} />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 md:flex md:justify-end">
            {view === "map" ? (
              <>
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
                  <SelectTrigger className="md:w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>{LOCKER_FILTERS.map((filter) => <SelectItem key={filter} value={filter}>{t(`lockers.filter_${filter}`)}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={zoneFilter} onValueChange={(v) => setZoneFilter(v as typeof zoneFilter)}>
                  <SelectTrigger className="md:w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>{ZONES.map((zone) => <SelectItem key={zone} value={zone}>{t(zone === "all" ? "lockers.allZones" : `lockers.zone_${zone}`)}</SelectItem>)}</SelectContent>
                </Select>
              </>
            ) : (
              <Select value={historyFilter} onValueChange={(v) => setHistoryFilter(v as typeof historyFilter)}>
                <SelectTrigger className="md:w-44"><SelectValue /></SelectTrigger>
                <SelectContent>{HISTORY_FILTERS.map((filter) => <SelectItem key={filter} value={filter}>{t(`lockers.history_${filter}`)}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
        </div>

        <TabsContent value="map" className="mt-4">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-xl" />)}</div>
          ) : lockersError || rentalsError ? (
            <Card><CardContent className="p-10 text-center"><p className="text-sm text-muted-foreground">{t("lockers.loadError")}</p><Button className="mt-4" variant="outline" onClick={() => refetchLockers()}>{t("lockers.retry")}</Button></CardContent></Card>
          ) : lockers.length === 0 ? (
            <Card className="border-dashed"><CardContent className="flex flex-col items-center p-10 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Archive className="h-7 w-7" /></div><h2 className="mt-4 text-lg font-semibold">{t("lockers.emptyTitle")}</h2><p className="mt-1 max-w-md text-sm text-muted-foreground">{t("lockers.emptyHint")}</p>{canEditLockers && <Button className="mt-5" onClick={openNewLocker}><Plus className="h-4 w-4 me-2" />{t("lockers.new")}</Button>}</CardContent></Card>
          ) : filteredLockers.length === 0 ? (
            <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">{t("lockers.noMatches")}</CardContent></Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredLockers.map((locker) => {
                const rental = activeByLocker.get(locker.id) ?? null;
                const phase = rental ? rentalPhase(rental) : null;
                return (
                  <button
                    key={locker.id}
                    type="button"
                    onClick={() => setDetailsLockerId(locker.id)}
                    className={cn(
                      "group relative min-h-44 overflow-hidden rounded-xl border bg-card p-4 text-start shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      rental && "border-primary/25 bg-primary/[0.03]",
                      (locker.status === "maintenance" || locker.status === "out_of_order") && "bg-muted/40",
                    )}
                  >
                    <div className={cn("absolute inset-x-0 top-0 h-1 bg-primary/70", !rental && locker.status === "available" && "bg-secondary", (locker.status === "maintenance" || locker.status === "out_of_order") && "bg-muted-foreground/30")} />
                    <div className="flex items-start justify-between gap-2">
                      <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground", rental && "bg-primary/10 text-primary")}><KeyRound className="h-5 w-5" /></div>
                      <Badge variant={rental ? "default" : locker.status === "out_of_order" ? "destructive" : "secondary"} className="text-[10px]">
                        {rental ? t(`lockers.rental_${rentalStatusKey(rental)}`) : t(`lockers.status_${locker.status}`)}
                      </Badge>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between gap-2">
                      <bdi className="text-xl font-bold tracking-tight">{locker.code}</bdi>
                      <span className="text-xs text-muted-foreground">{t(`lockers.zone_${locker.zone}`)}</span>
                    </div>
                    {rental ? (
                      <div className="mt-3 space-y-1.5">
                        <p className="flex items-center gap-1.5 truncate text-sm font-medium"><UserRound className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />{rental.customers?.full_name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">{t(phase === "scheduled" ? "lockers.startsOn" : "lockers.endsOn")} <bdi>{formatDate(phase === "scheduled" ? rental.starts_on : rental.ends_on)}</bdi></p>
                        {rental.payment_status === "due" && rental.price > 0 && <p className="text-xs font-medium text-foreground">{t("lockers.payment_due")} · <bdi>{rental.price.toLocaleString()} AFN</bdi></p>}
                      </div>
                    ) : (
                      <p className="mt-3 text-xs leading-5 text-muted-foreground">{locker.status === "available" ? t("lockers.readyToAssign") : locker.notes || t("lockers.notRentable")}</p>
                    )}
                    <ChevronRight className="absolute bottom-3 end-3 h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5 rtl:rotate-180 rtl:group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              {loading ? (
                <div className="space-y-3 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : filteredHistory.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">{t("lockers.noHistory")}</div>
              ) : (
                <>
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader><TableRow className="bg-muted/30"><TableHead>{t("lockers.customer")}</TableHead><TableHead>{t("lockers.code")}</TableHead><TableHead>{t("lockers.rentalPeriod")}</TableHead><TableHead>{t("lockers.duration")}</TableHead><TableHead>{t("lockers.price")}</TableHead><TableHead>{t("lockers.payment")}</TableHead><TableHead>{t("lockers.rentalStatus")}</TableHead><TableHead className="text-end"><span className="sr-only">{t("common.actions")}</span></TableHead></TableRow></TableHeader>
                      <TableBody>
                        {filteredHistory.map((rental) => (
                          <TableRow key={rental.id}>
                            <TableCell><div className="font-medium">{rental.customers?.full_name ?? "—"}</div><div className="mt-0.5 text-xs text-muted-foreground"><bdi>{rental.customers?.member_code ?? "—"}</bdi></div></TableCell>
                            <TableCell><Badge variant="outline"><bdi>{rental.lockers?.code ?? "—"}</bdi></Badge></TableCell>
                            <TableCell className="whitespace-nowrap text-xs text-muted-foreground"><bdi>{formatDate(rental.starts_on)} — {formatDate(rental.ends_on)}</bdi></TableCell>
                            <TableCell className="whitespace-nowrap"><bdi>{t("lockers.days", { count: rentalDurationDays(rental.starts_on, rental.ends_on) })}</bdi></TableCell>
                            <TableCell className="whitespace-nowrap font-medium"><bdi>{rental.price.toLocaleString()} AFN</bdi></TableCell>
                            <TableCell><Badge variant={rental.payment_status === "paid" ? "default" : "secondary"}>{rental.price === 0 ? t("lockers.free") : t(`lockers.payment_${rental.payment_status}`)}</Badge></TableCell>
                            <TableCell><span className="text-xs">{t(`lockers.rental_${rentalStatusKey(rental)}`)}</span></TableCell>
                            <TableCell className="text-end">{rental.status === "active" && <Button variant="ghost" size="icon" aria-label={t("lockers.viewRental")} onClick={() => setDetailsLockerId(rental.locker_id)}><Eye className="h-4 w-4" /></Button>}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="divide-y md:hidden">
                    {filteredHistory.map((rental) => (
                      <button key={rental.id} type="button" disabled={rental.status !== "active"} onClick={() => setDetailsLockerId(rental.locker_id)} className="w-full p-4 text-start disabled:cursor-default">
                        <div className="flex items-start justify-between gap-3"><div><p className="font-medium">{rental.customers?.full_name ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">{t("lockers.code")} <bdi>{rental.lockers?.code ?? "—"}</bdi> · <bdi>{rental.customers?.member_code ?? "—"}</bdi></p></div><Badge variant={rental.payment_status === "paid" ? "default" : "secondary"}>{rental.price === 0 ? t("lockers.free") : t(`lockers.payment_${rental.payment_status}`)}</Badge></div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><bdi>{formatDate(rental.starts_on)} — {formatDate(rental.ends_on)}</bdi><span className="font-medium text-foreground"><bdi>{rental.price.toLocaleString()} AFN</bdi></span></div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <LockerRentalDialog open={rentalOpen} onOpenChange={setRentalOpen} lockers={lockers} rental={editingRental} preselectedLockerId={preselectedLockerId} rates={rates} />
      <LockerFormDialog open={lockerFormOpen} onOpenChange={setLockerFormOpen} locker={editingLocker} hasActiveRental={!!editingLocker && activeByLocker.has(editingLocker.id)} />
      <LockerDetailsDialog
        open={!!detailsLockerId}
        onOpenChange={(open) => { if (!open) setDetailsLockerId(null); }}
        locker={detailsLocker}
        rental={detailsRental}
        canManageRentals={canManageRentals}
        canManageAccounting={canManageAccounting}
        canEditLocker={canEditLockers}
        onAssign={() => openNewRental(detailsLockerId)}
        onEditRental={openEditRental}
        onEditLocker={openEditLocker}
        onPayment={openPayment}
      />
      <LockerPaymentDialog open={!!paymentRental} onOpenChange={(open) => { if (!open) setPaymentRental(null); }} rental={paymentRental} />
      <LockerPriceDialog open={priceOpen} onOpenChange={setPriceOpen} value={rates} onSaved={refresh} />
    </div>
  );
}
