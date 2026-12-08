import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone } from "@/lib/phone";
import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  LogIn, LogOut, Search, UserPlus, Plus, Wallet, Receipt, Users, KeyRound, Lock,
  Clock, History, Star, X, Radio, ArrowDownUp,
} from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { MembershipBadge } from "@/components/MembershipBadge";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";
import { printSaleReceipt } from "@/lib/receipt";
import { VisitAccountDialog } from "@/components/visits/VisitAccountDialog";
import { suggestedKey, assignAvailableKeys } from "@/lib/visits/account";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { localizedError } from "@/lib/feedback";
import { groupOpenVisits } from "@/lib/visits/groups";
import { selectedVisitMembership } from "@/lib/visits/membershipCheckIn";
import { entranceAmountToPay, entrancePaymentError, type EntrancePaymentMethod } from "@/lib/visits/entrancePayment";

type PayTiming = "entrance" | "exit";
type Picked = { id: string; full_name: string; member_code?: string };
type InsideFilter = "all" | "due" | "tab" | "membership" | "long";

const LIVE_KEYS = ["open-visits", "available-keys", "available-lockers", "open-tab-charges", "dashboard", "pending-pay-later", "recent-visitors"];

function useVisitsRealtime(tenantId: string | undefined) {
  const qc = useQueryClient();
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!tenantId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const bump = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        LIVE_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      }, 250);
    };
    const filter = `tenant_id=eq.${tenantId}`;
    let ch = supabase.channel(`visits-live-${Math.random().toString(36).slice(2)}`);
    for (const table of ["visits", "pool_keys", "lockers", "visit_charges"]) {
      for (const event of ["INSERT", "UPDATE"] as const) {
        ch = ch.on("postgres_changes" as any, { event, schema: "public", table, filter }, bump);
      }
    }
    ch.subscribe((s) => setLive(s === "SUBSCRIBED"));
    return () => { if (timer) clearTimeout(timer); supabase.removeChannel(ch); };
  }, [tenantId, qc]);
  return live;
}

function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(i); }, [ms]);
  return now;
}

function fmtDuration(min: number) {
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export default function Visits() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { user, tenant, canViewAccounting, canManageAccounting } = useAuth();
  const live = useVisitsRealtime(tenant?.id);
  const now = useNow();

  const [search, setSearch] = useState("");
  const [keySearch, setKeySearch] = useState("");
  const [group, setGroup] = useState<Picked[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [selectedLocker, setSelectedLocker] = useState("");
  const [shareMode, setShareMode] = useState(false);
  const [useMembership, setUseMembership] = useState(true);
  const [payTiming, setPayTiming] = useState<PayTiming>("entrance");
  const [paymentMethod, setPaymentMethod] = useState<EntrancePaymentMethod>("cash");
  const [entranceDiscount, setEntranceDiscount] = useState("");

  const [insideQ, setInsideQ] = useState("");
  const [insideFilter, setInsideFilter] = useState<InsideFilter>("all");
  const [sortLongest, setSortLongest] = useState(false);

  const [quickOpen, setQuickOpen] = useState(false);
  const [quick, setQuick] = useState({ full_name: "", phone: "", gender: "male", entry_category: "" });
  const [checkoutFor, setCheckoutFor] = useState<string[] | null>(null);
  const [activeView, setActiveView] = useState("entrance");
  const [lastReceipts, setLastReceipts] = useState<string[]>([]);
  const [lastExit, setLastExit] = useState<string[]>([]);
  const [individual, setIndividual] = useState(false);
  const [personKeys, setPersonKeys] = useState<Record<string,string>>({});

  const primary = group[0]?.id ?? "";

  const { data: activeMembership } = useQuery({
    queryKey: ["active-membership", primary],
    queryFn: async () => {
      const { data } = await (supabase.rpc as any)("active_membership_for", { _customer_id: primary });
      if (!data?.id) return null;
      const { data: pkg } = await supabase.from("packages").select("name, color").eq("id", data.package_id).maybeSingle();
      return { ...data, package: pkg };
    },
    enabled: !!primary && canManageAccounting,
    staleTime: 0, refetchOnMount: "always",
  });

  const { data: feePreviews = [] } = useQuery({
    queryKey: ["entry-fee-group", group.map((g) => g.id).join(",")],
    queryFn: async () => Promise.all(group.map(async (g) => {
      const [{ data: fee }, { data: m }] = await Promise.all([
        (supabase.rpc as any)("compute_entry_fee", { _customer_id: g.id }),
        (supabase.rpc as any)("active_membership_for", { _customer_id: g.id }),
      ]);
      return { id: g.id, fee: fee as any, membershipId: (m as any)?.id ?? null };
    })),
    enabled: group.length > 0 && canManageAccounting,
    // Membership coverage must always be fresh: a package used up on the last visit must not look valid.
    staleTime: 0, refetchOnMount: "always",
  });

  const { data: customers = [], isFetching: searching } = useQuery({
    queryKey: ["customers-light", search],
    queryFn: async () => {
      let q = supabase.from("customers").select("id, member_code, full_name, phone").eq("status", "active").limit(30);
      const s = search.trim().replace(/[,()%]/g, " ");
      if (s) q = q.or(`full_name.ilike.%${s}%,member_code.ilike.%${s}%,phone.ilike.%${s}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!search.trim(),
  });

  const { data: recent = [] } = useQuery({
    queryKey: ["recent-visitors"],
    queryFn: async () => {
      const { data } = await supabase.from("visits")
        .select("customer_id, customers(id, full_name, member_code, status)")
        .order("entry_time", { ascending: false }).limit(60);
      const seen = new Set<string>(); const out: Picked[] = [];
      for (const v of (data ?? []) as any[]) {
        const c = v.customers;
        if (!c || c.status !== "active" || seen.has(c.id)) continue;
        seen.add(c.id); out.push(c);
        if (out.length >= 10) break;
      }
      return out;
    },
  });

  const { data: members = [] } = useQuery({
    enabled: canViewAccounting,
    queryKey: ["active-members-quick"],
    queryFn: async () => {
      const { data } = await supabase.from("memberships")
        .select("customer_id, customers(id, full_name, member_code, status)")
        .eq("status", "active").order("created_at", { ascending: false }).limit(40);
      const seen = new Set<string>(); const out: Picked[] = [];
      for (const v of (data ?? []) as any[]) {
        const c = v.customers;
        if (!c || c.status !== "active" || seen.has(c.id)) continue;
        seen.add(c.id); out.push(c);
        if (out.length >= 10) break;
      }
      return out;
    },
  });

  const { data: keys = [], isLoading: keysLoading } = useQuery({
    queryKey: ["available-keys"],
    queryFn: async () => {
      const { data, error } = await supabase.from("pool_keys").select("id, key_code").eq("status", "available").order("key_code");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: lockers = [] } = useQuery({
    queryKey: ["available-lockers"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("lockers").select("id, code, zone").eq("status", "available").order("code");
      return data ?? [];
    },
  });

  const { data: open = [], isLoading: openLoading } = useQuery({
    queryKey: ["open-visits"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visits")
        .select("id, entry_time, customer_id, key_id, locker_id, payment_due, membership_id, customers(full_name, member_code), pool_keys(key_code), lockers(code)")
        .is("exit_time", null)
        .order("entry_time", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: live ? false : 30_000,
  });

  const { data: openCharges = [] } = useQuery({
    enabled: canViewAccounting,
    queryKey: ["open-tab-charges"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("visit_charges").select("id, visit_id, line_total").is("settled_sale_id", null);
      return data ?? [];
    },
    refetchInterval: live ? false : 30_000,
  });

  const tabByVisit = useMemo(() => {
    const m = new Map<string, { count: number; total: number }>();
    for (const c of openCharges as any[]) {
      const e = m.get(c.visit_id) ?? { count: 0, total: 0 };
      e.count += 1; e.total += c.line_total; m.set(c.visit_id, e);
    }
    return m;
  }, [openCharges]);

  const insideById = useMemo(() => new Set((open as any[]).map((v) => v.customer_id)), [open]);
  const inGroup = useMemo(() => new Set(group.map((g) => g.id)), [group]);

  // Keys/lockers already in use (for sharing)
  const sharedKeys = useMemo(() => {
    const m = new Map<string, { id: string; key_code: string; count: number; locker_id: string | null }>();
    for (const v of open as any[]) {
      const e = m.get(v.key_id) ?? { id: v.key_id, key_code: v.pool_keys?.key_code ?? "—", count: 0, locker_id: v.locker_id };
      e.count++; m.set(v.key_id, e);
    }
    return [...m.values()].sort((a, b) => a.key_code.localeCompare(b.key_code));
  }, [open]);

  const keyList = shareMode ? sharedKeys : (keys as any[]);
  const filteredKeys = useMemo(() => {
    const q = keySearch.trim().toLowerCase();
    return (q ? keyList.filter((k: any) => k.key_code.toLowerCase().includes(q)) : keyList).slice(0, 60);
  }, [keyList, keySearch]);

  useEffect(() => {
    if (!shareMode) setSelectedKey(current => suggestedKey(keys, current));
  }, [keys, shareMode]);

  useEffect(() => {
    setPersonKeys(current => {
      const next = assignAvailableKeys(group, keys, current);
      return Object.keys(current).length === Object.keys(next).length && Object.keys(next).every(id => current[id] === next[id]) ? current : next;
    });
  }, [group, keys]);

  const selectedKeyCode = useMemo(
    () => (keyList as any[]).find((k) => k.id === selectedKey)?.key_code,
    [keyList, selectedKey],
  );

  const addPerson = (c: Picked) => {
    if (insideById.has(c.id)) { toast.error(t("visits.alreadyInside")); return; }
    if (inGroup.has(c.id)) return;
    setGroup((g) => [...g, c]);
    setSearch("");
  };
  const removePerson = (id: string) => setGroup((g) => g.filter((x) => x.id !== id));

  const resetForm = () => {
    setGroup([]); setSelectedKey(""); setSelectedLocker(""); setShareMode(false);
    setSearch(""); setKeySearch(""); setPayTiming("entrance"); setPaymentMethod("cash"); setEntranceDiscount(""); setUseMembership(true); setPersonKeys({});
  };

  const createCustomer = useMutation({
    mutationFn: async () => {
      normalizePhone(quick.phone);
      if (!quick.full_name.trim()) throw new Error("name required");
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const { data, error } = await supabase.from("customers").insert({
        tenant_id: tenantId, member_code: "",
        full_name: quick.full_name.trim(), phone: normalizePhone(quick.phone) || null,
        gender: quick.gender, entry_category: quick.entry_category || null, status: "active",
      } as any).select("id, full_name, member_code").single();
      if (error) throw error;
      return data;
    },
    onSuccess: (c: any) => {
      toast.success(t("visits.customerCreated"));
      setQuickOpen(false);
      setQuick({ full_name: "", phone: "", gender: "male", entry_category: "" });
      addPerson(c);
      qc.invalidateQueries({ queryKey: ["customers-light"] });
    },
    onError: (e: any) => toast.error(localizedError(e)),
  });

  const totalFee = useMemo(() => (feePreviews as any[]).reduce((s, p) => {
    const membershipId = selectedVisitMembership(p.membershipId, useMembership);
    return s + (membershipId ? 0 : (p.fee?.final ?? 0));
  }, 0), [feePreviews, useMembership]);

  const entranceDiscountAmount = entranceDiscount.trim() === "" ? 0 : Number(entranceDiscount);
  const entrancePaymentIssue = entrancePaymentError(payTiming === "entrance", totalFee, entranceDiscountAmount, paymentMethod);
  const entranceTotal = entranceAmountToPay(totalFee, entranceDiscountAmount);

  const checkIn = useMutation({
    mutationFn: async () => {
      if (!canManageAccounting) throw new Error(t("staffPage.paymentDenied"));
      if (!group.length || (individual ? group.some(p => !personKeys[p.id]) : !selectedKey)) throw new Error(t("visits.selectCustomerAndKey"));
      if (entrancePaymentIssue === "discount") throw new Error(t("entranceFlow.discountInvalid"));
      const lockerId = selectedLocker || (shareMode ? sharedKeys.find((k) => k.id === selectedKey)?.locker_id ?? null : null);
      const payNow = payTiming === "entrance";
      const discount = payNow && totalFee > 0 ? entranceDiscountAmount : 0;
      const { data, error } = individual ? await (supabase.rpc as any)("checkin_individual_keys", {
        _assignments: group.map(p => ({ customer_id: p.id, key_id: personKeys[p.id] })),
        _use_membership: useMembership, _pay_now: payNow, _payment_method: paymentMethod, _discount: discount,
      }) : await (supabase.rpc as any)("checkin_visit_group", {
        _customers: group.map(p => p.id), _key_id: selectedKey, _locker_id: lockerId,
        _use_membership: useMembership, _pay_now: payNow, _share_existing: shareMode,
        _payment_method: paymentMethod, _discount: discount,
      });
      if (error) throw error;
      return data as { visit_ids: string[]; sale_ids: string[] };
    },
    onSuccess: async (result) => {
      toast.success(t("visits.checkedInCount", { count: group.length }));
      setLastReceipts(result.sale_ids);
      resetForm();
      LIVE_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      qc.invalidateQueries({ queryKey: ["active-membership"] });
      qc.invalidateQueries({ queryKey: ["entry-fee-group"] });
      qc.invalidateQueries({ queryKey: ["memberships"] });
    },
    onError: (e: any) => toast.error(localizedError(e)),
  });

  // Inside-now list with filters
  const filteredOpen = useMemo(() => {
    const q = insideQ.trim().toLowerCase();
    let list = (open as any[]).filter((v) => {
      if (q) {
        const hay = [v.customers?.full_name, v.customers?.member_code, v.pool_keys?.key_code, v.lockers?.code].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const mins = (now - new Date(v.entry_time).getTime()) / 60000;
      switch (insideFilter) {
        case "due": return !!v.payment_due;
        case "tab": return tabByVisit.has(v.id);
        case "membership": return !!v.membership_id;
        case "long": return mins >= 120;
        default: return true;
      }
    });
    if (sortLongest) list = [...list].sort((a, b) => +new Date(a.entry_time) - +new Date(b.entry_time));
    return list;
  }, [open, insideQ, insideFilter, sortLongest, tabByVisit, now]);

  const groups = useMemo(() => groupOpenVisits(filteredOpen as any[]), [filteredOpen]);
  const keyCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of open as any[]) m.set(v.key_id, (m.get(v.key_id) ?? 0) + 1);
    return m;
  }, [open]);

  const filterCounts = useMemo(() => ({
    all: open.length,
    due: (open as any[]).filter((v) => v.payment_due).length,
    tab: (open as any[]).filter((v) => tabByVisit.has(v.id)).length,
    membership: (open as any[]).filter((v) => v.membership_id).length,
    long: (open as any[]).filter((v) => now - new Date(v.entry_time).getTime() >= 120 * 60000).length,
  }), [open, tabByVisit, now]);

  const unpaidTabsTotal = useMemo(() => (openCharges as any[]).reduce((s, c) => s + c.line_total, 0), [openCharges]);
  const showFee = group.length > 0 && totalFee > 0;
  const quickPicks = (list: Picked[]) => list.filter((c) => !insideById.has(c.id) && !inGroup.has(c.id)).slice(0, 8);

  const stats = [
    { icon: Users, label: t("visits.statInside"), value: open.length },
    { icon: KeyRound, label: t("visits.statFreeKeys"), value: keys.length },
    { icon: Lock, label: t("visits.statFreeLockers"), value: lockers.length },
    { icon: Wallet, label: t("visits.statOpenTabs"), value: `${unpaidTabsTotal} ؋`, finance: true },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">{t("visits.title")}</h1>
        <div className="flex items-center gap-2">
          <Badge variant={live ? "default" : "outline"} className="gap-1.5">
            <Radio className={`h-3 w-3 ${live ? "animate-pulse" : ""}`} />
            {live ? t("visits.live") : t("visits.connecting")}
          </Badge>
          <Button asChild variant="outline" size="sm">
            <a href="/app/visits/history"><History className="h-4 w-4 me-1.5" />{t("visits.history")}</a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.filter((s) => !s.finance || canViewAccounting).map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <s.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground truncate">{s.label}</div>
                <div className="text-xl font-semibold tabular-nums">{s.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={activeView} onValueChange={setActiveView}>
        <TabsList className="w-full sm:w-auto"><TabsTrigger value="entrance" className="gap-2"><LogIn className="h-4 w-4" />{t("entranceFlow.entrance")}</TabsTrigger><TabsTrigger value="exit" className="gap-2"><LogOut className="h-4 w-4" />{t("entranceFlow.exit")} <Badge variant="secondary">{open.length}</Badge></TabsTrigger></TabsList>
      </Tabs>
      {lastExit.length > 0 && <Button variant="outline" className="w-fit" onClick={() => setCheckoutFor(lastExit)}><Receipt className="h-4 w-4 me-2" />{t("entranceFlow.lastExit")}</Button>}
      {lastReceipts.length > 0 && <div className="flex flex-wrap items-center gap-2 border-b pb-3"><span className="text-sm text-muted-foreground">{t("entranceFlow.receipts")}</span>{lastReceipts.map((id, n) => <Button key={id} size="sm" variant="outline" onClick={() => printSaleReceipt(id).catch(e=>toast.error(localizedError(e)))}><Receipt className="h-4 w-4 me-2" />{t("entranceFlow.bill")} <bdi className="ms-1">{n+1}</bdi></Button>)}</div>}
      <div className="grid grid-cols-1 gap-6 items-start">
        {/* ------------------------- Check-in ------------------------- */}
        {canManageAccounting && activeView === "entrance" && <Card className="border-0 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <LogIn className="h-4 w-4" /> {t("visits.checkIn")}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Step 1: customers */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground text-[11px] flex items-center justify-center">1</span>
                  {t("visits.whoIsEntering")}
                </Label>
                <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
                  <DialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
                      <UserPlus className="h-3.5 w-3.5 me-1" />{t("visits.quickCreate")}
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <DialogHeader><DialogTitle>{t("visits.quickCreate")}</DialogTitle></DialogHeader>
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label>{t("customers.fullName")}</Label>
                        <Input value={quick.full_name} onChange={(e) => setQuick({ ...quick, full_name: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>{t("common.phone")}</Label>
                        <PhoneInput value={quick.phone} onChange={(e) => setQuick({ ...quick, phone: e.target.value })} />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>{t("customers.gender")}</Label>
                          <Select value={quick.gender} onValueChange={(v) => setQuick({ ...quick, gender: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="male">{t("customers.male")}</SelectItem>
                              <SelectItem value="female">{t("customers.female")}</SelectItem>
                              <SelectItem value="other">{t("customers.other")}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label>{t("visits.entryCategory")}</Label>
                          <Select value={quick.entry_category || "auto"} onValueChange={(v) => setQuick({ ...quick, entry_category: v === "auto" ? "" : v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="auto">{t("visits.auto")}</SelectItem>
                              <SelectItem value="male">{t("entryFees.cat_male")}</SelectItem>
                              <SelectItem value="female">{t("entryFees.cat_female")}</SelectItem>
                              <SelectItem value="kid">{t("entryFees.cat_kid")}</SelectItem>
                              <SelectItem value="senior">{t("entryFees.cat_senior")}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setQuickOpen(false)}>{t("common.cancel")}</Button>
                      <Button onClick={() => createCustomer.mutate()} disabled={createCustomer.isPending || !quick.full_name.trim()}>
                        {t("common.save")}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input className="ps-9" placeholder={t("visits.searchCustomer")} value={search} onChange={(e) => setSearch(e.target.value)} />
                {search && (
                  <button type="button" onClick={() => setSearch("")} className="absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {search.trim() ? (
                <div className="border rounded-lg max-h-56 overflow-auto bg-card divide-y">
                  {searching && customers.length === 0 ? (
                    <div className="p-2 space-y-2"><Skeleton className="h-8" /><Skeleton className="h-8" /></div>
                  ) : customers.length === 0 ? (
                    <div className="p-3 text-sm text-muted-foreground">{t("visits.noMatch")}</div>
                  ) : customers.map((c: any) => {
                    const inside = insideById.has(c.id); const added = inGroup.has(c.id);
                    return (
                      <button key={c.id} type="button" disabled={inside || added} onClick={() => addPerson(c)}
                        className="w-full text-start px-3 py-2 hover:bg-accent text-sm flex items-center justify-between gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{c.full_name}</div>
                          <div className="text-xs text-muted-foreground">{c.member_code} · {c.phone ?? "—"}</div>
                        </div>
                        {inside ? <Badge variant="secondary">{t("visits.inside")}</Badge>
                          : added ? <Badge variant="outline">{t("visits.added")}</Badge>
                          : <Plus className="h-4 w-4 text-muted-foreground" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  {quickPicks(recent).length > 0 && (
                    <div>
                      <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1"><Clock className="h-3 w-3" />{t("visits.recent")}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {quickPicks(recent).map((c) => (
                          <button key={c.id} type="button" onClick={() => addPerson(c)}
                            className="text-xs rounded-full border px-2.5 py-1 hover:bg-accent hover:border-primary/50 transition-colors">
                            {c.full_name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {quickPicks(members).length > 0 && (
                    <div>
                      <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1"><Star className="h-3 w-3" />{t("visits.members")}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {quickPicks(members).map((c) => (
                          <button key={c.id} type="button" onClick={() => addPerson(c)}
                            className="text-xs rounded-full border border-primary/30 bg-primary/5 px-2.5 py-1 hover:bg-primary/10 transition-colors">
                            {c.full_name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {group.length > 0 && (
                <div className="rounded-lg border bg-muted/30 p-2 space-y-1.5">
                  <div className="text-xs text-muted-foreground flex items-center gap-1 px-1">
                    <Users className="h-3.5 w-3.5" /> {t("entranceFlow.people", { count: group.length })}
                  </div>
                  {group.map((g) => {
                    const p = (feePreviews as any[]).find((x) => x.id === g.id);
                    const usesM = !!selectedVisitMembership(p?.membershipId, useMembership);
                    return (
                      <div key={g.id} className="flex items-center justify-between gap-2 rounded-md bg-card border px-2 py-1.5">
                        <div className="min-w-0 flex items-center gap-2">
                          <MembershipBadge customerId={g.id} />
                          <span className="text-sm font-medium truncate">{g.full_name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {usesM ? t("visits.viaMembership") : p ? `${p.fee?.final ?? 0} ؋` : "…"}
                          </span>
                          <button type="button" onClick={() => removePerson(g.id)} className="text-muted-foreground hover:text-destructive">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between gap-2 pt-1 px-1 flex-wrap">
                    {(feePreviews as any[]).some((p) => p.membershipId) ? (
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" className="h-4 w-4 rounded border-input" checked={useMembership} onChange={(e) => setUseMembership(e.target.checked)} />
                        {t("memberships.useEntry")}
                      </label>
                    ) : <span />}
                    {group.length === 1 && !activeMembership && (
                      <SellMembershipDialog customerId={primary} forCurrentVisit onSold={(include) => setUseMembership(include)} trigger={<Button size="sm" variant="outline" className="h-7 text-xs">{t("memberships.sell")}</Button>} />
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Step 2: key & locker */}
            <section className="space-y-3">
              <RadioGroup value={individual ? "individual" : "shared"} onValueChange={v => { setIndividual(v === "individual"); if(v === "individual") setShareMode(false); }} className="grid gap-2">
                <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="shared" />{t("entranceFlow.shared")}</label>
                <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="individual" />{t("entranceFlow.individual")}</label>
              </RadioGroup>
              {individual ? <div className="space-y-3">{group.map(person => <div key={person.id} className="space-y-1"><Label>{person.full_name}</Label><Select value={personKeys[person.id] || undefined} onValueChange={v=>setPersonKeys(current=>({...current,[person.id]:v}))}><SelectTrigger><SelectValue placeholder={t("visits.searchKey")} /></SelectTrigger><SelectContent>{keys.filter(k=>k.id===personKeys[person.id] || !group.some(p=>p.id!==person.id && personKeys[p.id]===k.id)).map(k=><SelectItem key={k.id} value={k.id}><bdi>{k.key_code}</bdi></SelectItem>)}</SelectContent></Select></div>)}</div> : <>

              <div className="flex items-center justify-between gap-2">
                <Label className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground text-[11px] flex items-center justify-center">2</span>
                  {t("visits.keyAndLocker")}
                </Label>
                <label className="flex items-center gap-2 text-xs">
                  <Switch checked={shareMode} onCheckedChange={(v) => { setShareMode(v); setSelectedKey(""); setKeySearch(""); }} />
                  {t("visits.shareExistingKey")}
                </label>
              </div>
              <div className="relative">
                <KeyRound className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input className="ps-9" placeholder={t("visits.searchKey")} value={keySearch} onChange={(e) => setKeySearch(e.target.value)} />
              </div>
              <div className="border rounded-lg max-h-40 overflow-auto bg-card">
                {keysLoading ? (
                  <div className="grid grid-cols-4 gap-1 p-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-7" />)}</div>
                ) : filteredKeys.length === 0 ? (
                  <div className="p-3 text-sm text-muted-foreground">{shareMode ? t("visits.noSharedKeys") : t("visits.noFreeKeys")}</div>
                ) : (
                  <div className="grid grid-cols-4 gap-1 p-2">
                    {filteredKeys.map((k: any) => (
                      <button key={k.id} type="button" onClick={() => setSelectedKey(k.id)}
                        className={`relative px-2 py-1.5 text-xs rounded border text-center hover:bg-accent transition-colors ${selectedKey === k.id ? "bg-primary text-primary-foreground border-primary hover:bg-primary" : ""}`}>
                        {k.key_code}
                        {shareMode && <span className="ms-1 opacity-70">·{k.count}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {!shareMode && selectedKeyCode && <p className="text-xs text-muted-foreground">{t("entranceFlow.suggested")}: <bdi>{selectedKeyCode}</bdi></p>}
              {!shareMode && (
                <Select value={selectedLocker || "none"} onValueChange={(v) => setSelectedLocker(v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder={t("visits.selectLocker")} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("visits.noLocker")}</SelectItem>
                    {lockers.map((l: any) => (
                      <SelectItem key={l.id} value={l.id}>{l.code} · {t(`lockers.zone_${l.zone}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {shareMode && <p className="text-xs text-muted-foreground">{t("visits.shareHint")}</p>}
              </>}
            </section>

            {/* Step 3: payment */}
            {showFee && (
              <section className="space-y-2">
                <Label className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground text-[11px] flex items-center justify-center">3</span>
                  {t("visits.payTiming")}
                </Label>
                <RadioGroup value={payTiming} onValueChange={(v) => { setPayTiming(v as PayTiming); if (v === "exit") setEntranceDiscount(""); }} className="grid grid-cols-2 gap-2">
                  {(["entrance", "exit"] as PayTiming[]).map((opt) => (
                    <label key={opt} className={`flex items-center gap-2 rounded-md border px-2 py-2 cursor-pointer text-xs ${payTiming === opt ? "border-primary bg-primary/5" : ""}`}>
                      <RadioGroupItem value={opt} />
                      <span>{t(opt === "entrance" ? "visits.payAtEntrance" : "visits.payAtExit")}</span>
                    </label>
                  ))}
                </RadioGroup>
              </section>
            )}

            {showFee && payTiming === "entrance" && (
              <section aria-label={t("entranceFlow.entrancePayment")} className="lg:col-span-2 rounded-xl border border-primary/25 bg-primary/[0.035] p-4 space-y-4">
                <div>
                  <h3 className="font-semibold flex items-center gap-2"><Wallet className="h-4 w-4 text-primary" />{t("entranceFlow.entrancePayment")}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{t("entranceFlow.entrancePaymentHint")}</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="entrance-discount">{t("entranceFlow.entranceDiscount")}</Label>
                    <div className="relative">
                      <Input id="entrance-discount" type="number" inputMode="numeric" min="0" max={totalFee} step="1" value={entranceDiscount} onChange={(e) => setEntranceDiscount(e.target.value)} className="pe-10" aria-invalid={entrancePaymentIssue === "discount"} />
                      <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">؋</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[0, 5, 10, 20].map((percent) => <Button key={percent} type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setEntranceDiscount(String(Math.floor(totalFee * percent / 100)))}>{percent}%</Button>)}
                    </div>
                    <p className="text-xs text-muted-foreground">{t("entranceFlow.entranceDiscountHint")}</p>
                    {entrancePaymentIssue === "discount" && <p role="alert" className="text-xs text-destructive">{t("entranceFlow.discountInvalid")}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>{t("entranceFlow.method")}</Label>
                    <RadioGroup value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as EntrancePaymentMethod)} className="grid grid-cols-3 gap-2">
                      {(["cash", "card", "other"] as EntrancePaymentMethod[]).map((method) => (
                        <label key={method} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs cursor-pointer ${paymentMethod === method ? "border-primary bg-primary/10 font-medium" : "bg-card"}`}>
                          <RadioGroupItem value={method} aria-label={t(method === "cash" ? "pos.cash" : method === "card" ? "pos.card" : "pos.otherPay")} />
                          <span>{t(method === "cash" ? "pos.cash" : method === "card" ? "pos.card" : "pos.otherPay")}</span>
                        </label>
                      ))}
                    </RadioGroup>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-card border p-3 text-center">
                  <div><div className="text-[11px] text-muted-foreground">{t("entranceFlow.beforeDiscount")}</div><div className="font-semibold tabular-nums"><bdi>{totalFee} ؋</bdi></div></div>
                  <div><div className="text-[11px] text-muted-foreground">{t("entranceFlow.discount")}</div><div className="font-semibold tabular-nums"><bdi>−{entrancePaymentIssue ? 0 : entranceDiscountAmount} ؋</bdi></div></div>
                  <div><div className="text-[11px] text-muted-foreground">{t("entranceFlow.amountToPay")}</div><div className="font-bold text-primary tabular-nums"><bdi>{entranceTotal} ؋</bdi></div></div>
                </div>
              </section>
            )}

            <div className="lg:col-span-2 border-t py-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm min-w-0">
                <div className="text-muted-foreground text-xs">{t("visits.entryFee")}</div>
                <div className="font-semibold tabular-nums">{totalFee} ؋</div>
                {selectedKeyCode && <div className="text-xs text-muted-foreground truncate">{t("keys.code")}: {selectedKeyCode}</div>}
              </div>
              <Button size="lg" onClick={() => checkIn.mutate()} disabled={!group.length || (individual ? group.some(p => !personKeys[p.id]) : !selectedKey) || checkIn.isPending || entrancePaymentIssue !== null}>
                <LogIn className="h-4 w-4 me-2" />
                {showFee && payTiming === "entrance" ? t("entranceFlow.payNow") : group.length > 1 ? t("visits.checkInGroup", { count: group.length }) : t("visits.checkIn")}
              </Button>
            </div>
          </CardContent>
        </Card>

        }
        {/* ------------------------- Inside now ------------------------- */}
        {(activeView === "exit" || !canManageAccounting) && <Card className="border-0 shadow-none">
          <CardHeader className="pb-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">{t("entranceFlow.exit")} ({open.length})</CardTitle>
              <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setSortLongest((s) => !s)}>
                <ArrowDownUp className="h-3.5 w-3.5 me-1" />{sortLongest ? t("visits.sortLongest") : t("visits.sortNewest")}
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="ps-9" placeholder={t("visits.filterInside")} value={insideQ} onChange={(e) => setInsideQ(e.target.value)} />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {(["all", "due", "tab", "membership", "long"] as InsideFilter[]).map((f) => (
                <button key={f} type="button" onClick={() => setInsideFilter(f)}
                  className={`shrink-0 text-xs rounded-full border px-3 py-1 transition-colors ${insideFilter === f ? "bg-primary text-primary-foreground border-primary" : "hover:bg-accent"}`}>
                  {t(`visits.filter_${f}`)} <span className="opacity-70 tabular-nums">{filterCounts[f]}</span>
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {openLoading ? (
              <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
            ) : groups.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
                {open.length === 0 ? t("visits.noOne") : t("visits.noMatch")}
              </div>
            ) : (
              <div className="space-y-3">
                {groups.map((g) => {
                  const shared = (keyCounts.get(g.keyId) ?? 0) > 1;
                  const groupOwes = g.visits.some((v: any) => v.payment_due || tabByVisit.has(v.id));
                  return (
                    <div key={g.keyId} className={`rounded-xl border ${shared ? "border-primary/40 bg-primary/[0.03]" : ""}`}>
                      {shared && (
                        <div className="flex items-center justify-between gap-2 px-3 pt-2 text-xs">
                          <Badge variant="secondary" className="gap-1"><KeyRound className="h-3 w-3" />{t("visits.sharedKey")} · {g.keyCode} · {keyCounts.get(g.keyId)}</Badge>
                          {canManageAccounting && g.visits.length > 1 && (
                            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setCheckoutFor((open as any[]).filter(v => v.key_id === g.keyId).map(v => v.id))}>
                              <LogOut className="h-3.5 w-3.5 me-1" />{t("entranceFlow.groupReview")}
                            </Button>
                          )}
                        </div>
                      )}
                      <ul className="divide-y">
                        {g.visits.map((v: any) => {
                          const minutes = Math.max(0, Math.floor((now - new Date(v.entry_time).getTime()) / 60000));
                          const tab = tabByVisit.get(v.id);
                          const owes = !!v.payment_due || !!tab;
                          return (
                            <li key={v.id} className="flex items-center justify-between p-3 gap-3 flex-wrap">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold shrink-0">
                                  {(v.customers?.full_name ?? "?").slice(0, 1)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-medium flex items-center gap-2 flex-wrap">
                                    <span className="truncate">{v.customers?.full_name ?? "—"}</span>
                                    {v.membership_id && <Badge variant="outline" className="text-[10px]">{t("visits.filter_membership")}</Badge>}
                                    {v.payment_due && <Badge variant="outline" className="border-destructive/50 text-destructive">{t("visits.paymentDue")}</Badge>}
                                    {canViewAccounting && tab && <Badge variant="secondary">{t("visits.tab")}: {tab.total} ؋</Badge>}
                                  </div>
                                  <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                                    <span className="inline-flex items-center gap-1"><KeyRound className="h-3 w-3" />{v.pool_keys?.key_code ?? "—"}</span>
                                    {v.lockers?.code && <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />{v.lockers.code}</span>}
                                    <span className={`inline-flex items-center gap-1 tabular-nums ${minutes >= 120 ? "text-destructive font-medium" : ""}`}>
                                      <Clock className="h-3 w-3" />{fmtDuration(minutes)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              {canManageAccounting && <Button size="sm" variant={owes ? "default" : "outline"} onClick={() => setCheckoutFor([v.id])}>
                                <Wallet className="h-4 w-4 me-2" />{t("entranceFlow.review")}
                              </Button>}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>}
      </div>

      {checkoutFor && (
        <VisitAccountDialog visitIds={checkoutFor} onClose={() => setCheckoutFor(null)} onDone={() => {
          setLastExit(checkoutFor);
          LIVE_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
        }} />
      )}
    </div>
  );
}
