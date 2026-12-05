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
  LogIn, LogOut, Search, UserPlus, Plus, Trash2, Wallet, Receipt, Users, KeyRound, Lock,
  Clock, History, Star, X, Radio, ArrowDownUp,
} from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { MembershipBadge } from "@/components/MembershipBadge";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";
import { printSaleReceipt } from "@/lib/receipt";
import { groupOpenVisits } from "@/lib/visits/groups";

type PayTiming = "entrance" | "exit" | "pos";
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

  const [insideQ, setInsideQ] = useState("");
  const [insideFilter, setInsideFilter] = useState<InsideFilter>("all");
  const [sortLongest, setSortLongest] = useState(false);

  const [quickOpen, setQuickOpen] = useState(false);
  const [quick, setQuick] = useState({ full_name: "", phone: "", gender: "male", entry_category: "" });
  const [tabFor, setTabFor] = useState<any | null>(null);
  const [checkoutFor, setCheckoutFor] = useState<any | null>(null);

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
    setSearch(""); setKeySearch(""); setPayTiming("entrance");
  };

  const createCustomer = useMutation({
    mutationFn: async () => {
      if (!quick.full_name.trim()) throw new Error("name required");
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const { data, error } = await supabase.from("customers").insert({
        tenant_id: tenantId, member_code: "",
        full_name: quick.full_name.trim(), phone: quick.phone.trim() || null,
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
    onError: (e: any) => toast.error(e.message),
  });

  const totalFee = useMemo(() => (feePreviews as any[]).reduce((s, p) => {
    const usesM = useMembership && !!p.membershipId;
    return s + (usesM ? 0 : (p.fee?.final ?? 0));
  }, 0), [feePreviews, useMembership]);

  const checkIn = useMutation({
    mutationFn: async () => {
      if (!canManageAccounting) throw new Error(t("staffPage.paymentDenied"));
      if (!group.length || !selectedKey) throw new Error(t("visits.selectCustomerAndKey"));
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const { data: shift } = await supabase.from("cashbox_sessions").select("id")
        .eq("operator_id", user?.id ?? "").eq("status", "open").maybeSingle();
      const lockerId = selectedLocker || (shareMode ? sharedKeys.find((k) => k.id === selectedKey)?.locker_id ?? null : null);
      const saleIds: string[] = [];

      for (const person of group) {
        const p = (feePreviews as any[]).find((x) => x.id === person.id);
        const membershipId = useMembership ? p?.membershipId ?? null : null;
        const fee = p?.fee?.final ?? 0;
        const needsCharge = !membershipId && fee > 0;

        if (needsCharge && payTiming === "entrance") {
          const { data: sale, error: sErr } = await supabase.from("sales").insert({
            tenant_id: tenantId, customer_id: person.id, operator_id: user?.id,
            cashbox_session_id: shift?.id ?? null, subtotal: fee, discount: 0, total: fee,
            payment_method: "cash", status: "completed",
            notes: `Entrance (${p?.fee?.category})${p?.fee?.discount_name ? " - " + p.fee.discount_name : ""}`,
          } as any).select("id").single();
          if (sErr) throw sErr;
          const { error: iErr } = await supabase.from("sale_items").insert({
            sale_id: sale.id, tenant_id: tenantId, kind: "entry", qty: 1, unit_price: fee, line_total: fee,
          } as any);
          if (iErr) throw iErr;
          saleIds.push(sale.id);
        }

        const { error } = await supabase.from("visits").insert({
          tenant_id: tenantId, customer_id: person.id, key_id: selectedKey,
          locker_id: lockerId, operator_id: user?.id, membership_id: membershipId,
          payment_due: needsCharge && payTiming === "exit",
        } as any);
        if (error) throw error;
      }
      return saleIds;
    },
    onSuccess: async (saleIds) => {
      toast.success(t("visits.checkedInCount", { count: group.length }));
      resetForm();
      for (const id of saleIds) { try { await printSaleReceipt(id); } catch {} }
      LIVE_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      qc.invalidateQueries({ queryKey: ["active-membership"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const exitWithoutCharge = useMutation({
    mutationFn: async (ids: string[]) => {
      if (!canManageAccounting) throw new Error(t("staffPage.paymentDenied"));
      for (const id of ids) {
        const { data: v } = await supabase.from("visits").select("payment_due").eq("id", id).maybeSingle();
        if ((v as any)?.payment_due) throw new Error(t("visits.cannotExitOwes"));
        const { data: ch } = await (supabase as any).from("visit_charges").select("id").eq("visit_id", id).is("settled_sale_id", null).limit(1);
        if ((ch as any[])?.length) throw new Error(t("visits.cannotExitOwes"));
      }
      const { error } = await supabase.from("visits").update({ exit_time: new Date().toISOString() }).in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("visits.checkedOut"));
      LIVE_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    },
    onError: (e: any) => toast.error(e.message),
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

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        {/* ------------------------- Check-in ------------------------- */}
        {canManageAccounting && <Card className="xl:col-span-2 xl:sticky xl:top-20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <LogIn className="h-4 w-4" /> {t("visits.checkIn")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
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
                        <Input value={quick.phone} onChange={(e) => setQuick({ ...quick, phone: e.target.value })} />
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
                    <Users className="h-3.5 w-3.5" /> {t("visits.groupCount", { count: group.length })}
                  </div>
                  {group.map((g) => {
                    const p = (feePreviews as any[]).find((x) => x.id === g.id);
                    const usesM = useMembership && !!p?.membershipId;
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
                      <SellMembershipDialog customerId={primary} trigger={<Button size="sm" variant="outline" className="h-7 text-xs">{t("memberships.sell")}</Button>} />
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Step 2: key & locker */}
            <section className="space-y-2">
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
            </section>

            {/* Step 3: payment */}
            {showFee && (
              <section className="space-y-2">
                <Label className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground text-[11px] flex items-center justify-center">3</span>
                  {t("visits.payTiming")}
                </Label>
                <RadioGroup value={payTiming} onValueChange={(v) => setPayTiming(v as PayTiming)} className="grid grid-cols-3 gap-2">
                  {(["entrance", "exit", "pos"] as PayTiming[]).map((opt) => (
                    <label key={opt} className={`flex items-center gap-2 rounded-md border px-2 py-2 cursor-pointer text-xs ${payTiming === opt ? "border-primary bg-primary/5" : ""}`}>
                      <RadioGroupItem value={opt} />
                      <span>{t(opt === "entrance" ? "visits.payAtEntrance" : opt === "exit" ? "visits.payAtExit" : "visits.payAtPosLater")}</span>
                    </label>
                  ))}
                </RadioGroup>
              </section>
            )}

            <div className="rounded-lg border bg-muted/30 p-3 flex items-center justify-between gap-3">
              <div className="text-sm min-w-0">
                <div className="text-muted-foreground text-xs">{t("visits.entryFee")}</div>
                <div className="font-semibold tabular-nums">{totalFee} ؋</div>
                {selectedKeyCode && <div className="text-xs text-muted-foreground truncate">{t("keys.code")}: {selectedKeyCode}</div>}
              </div>
              <Button size="lg" onClick={() => checkIn.mutate()} disabled={!group.length || !selectedKey || checkIn.isPending}>
                <LogIn className="h-4 w-4 me-2" />
                {group.length > 1 ? t("visits.checkInGroup", { count: group.length }) : t("visits.checkIn")}
              </Button>
            </div>
          </CardContent>
        </Card>

        }
        {/* ------------------------- Inside now ------------------------- */}
        <Card className={canManageAccounting ? "xl:col-span-3" : "xl:col-span-5"}>
          <CardHeader className="pb-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">{t("visits.currentInside")} ({open.length})</CardTitle>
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
                          {canManageAccounting && !groupOwes && g.visits.length > 1 && (
                            <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={exitWithoutCharge.isPending}
                              onClick={() => exitWithoutCharge.mutate(g.visits.map((v: any) => v.id))}>
                              <LogOut className="h-3.5 w-3.5 me-1" />{t("visits.checkOutGroup")}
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
                              {canManageAccounting && <div className="flex items-center gap-1.5">
                                <Button size="sm" variant="ghost" onClick={() => setTabFor(v)}>
                                  <Plus className="h-4 w-4 me-1" />{t("visits.addToTab")}
                                </Button>
                                {owes ? (
                                  <Button size="sm" onClick={() => setCheckoutFor(v)}>
                                    <Wallet className="h-4 w-4 me-2" />{t("visits.payAndExit")}
                                  </Button>
                                ) : (
                                  <Button size="sm" variant="outline" disabled={exitWithoutCharge.isPending} onClick={() => exitWithoutCharge.mutate([v.id])}>
                                    <LogOut className="h-4 w-4 me-2" />{t("visits.checkOut")}
                                  </Button>
                                )}
                              </div>}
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
        </Card>
      </div>

      {tabFor && (
        <AddToTabDialog visit={tabFor} onClose={() => setTabFor(null)} onSaved={() => {
          qc.invalidateQueries({ queryKey: ["open-tab-charges"] });
        }} />
      )}
      {checkoutFor && (
        <CheckoutVisitDialog visit={checkoutFor} onClose={() => setCheckoutFor(null)} onDone={() => {
          LIVE_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
        }} />
      )}
    </div>
  );
}

/* ----------------------------- Add to tab ----------------------------- */

function AddToTabDialog({ visit, onClose, onSaved }: { visit: any; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: products = [] } = useQuery({
    queryKey: ["tab-products"],
    queryFn: async () => {
      const { data } = await supabase.from("products").select("id, name, price").eq("active", true).order("name");
      return data ?? [];
    },
  });
  const { data: packages = [] } = useQuery({
    queryKey: ["tab-packages"],
    queryFn: async () => {
      const { data } = await supabase.from("packages").select("id, name, price").eq("active", true).order("name");
      return data ?? [];
    },
  });
  const { data: charges = [] } = useQuery({
    queryKey: ["visit-charges", visit.id],
    queryFn: async () => {
      const { data } = await (supabase as any).from("visit_charges")
        .select("id, name, qty, unit_price, line_total")
        .eq("visit_id", visit.id).is("settled_sale_id", null).order("created_at");
      return data ?? [];
    },
  });
  const qc = useQueryClient();

  const addLine = useMutation({
    mutationFn: async (payload: { kind: "product" | "package"; id: string; name: string; price: number }) => {
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      const { error } = await (supabase as any).from("visit_charges").insert({
        tenant_id: tenantId, visit_id: visit.id,
        kind: payload.kind,
        product_id: payload.kind === "product" ? payload.id : null,
        package_id: payload.kind === "package" ? payload.id : null,
        name: payload.name, qty: 1, unit_price: payload.price, line_total: payload.price,
        operator_id: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["visit-charges", visit.id] });
      onSaved();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const removeLine = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("visit_charges").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["visit-charges", visit.id] });
      onSaved();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const total = (charges as any[]).reduce((s, l) => s + l.line_total, 0);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("visits.addToTab")} · {visit.customers?.full_name ?? "—"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">{t("products.title")}</Label>
            <div className="border rounded-md max-h-72 overflow-auto">
              {(products as any[]).map((p) => (
                <button key={p.id} type="button"
                  onClick={() => addLine.mutate({ kind: "product", id: p.id, name: p.name, price: p.price })}
                  className="w-full text-start px-3 py-2 hover:bg-accent text-sm flex items-center justify-between">
                  <span>{p.name}</span><span className="text-muted-foreground">{p.price} ؋</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label className="text-xs">{t("packages.title") || "Packages"}</Label>
            <div className="border rounded-md max-h-72 overflow-auto">
              {(packages as any[]).map((p) => (
                <button key={p.id} type="button"
                  onClick={() => addLine.mutate({ kind: "package", id: p.id, name: p.name, price: p.price })}
                  className="w-full text-start px-3 py-2 hover:bg-accent text-sm flex items-center justify-between">
                  <span>{p.name}</span><span className="text-muted-foreground">{p.price} ؋</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t pt-2">
          <Label className="text-xs">{t("visits.tab")}</Label>
          {(charges as any[]).length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">{t("visits.tabEmpty")}</p>
          ) : (
            <ul className="divide-y">
              {(charges as any[]).map((c) => (
                <li key={c.id} className="flex items-center justify-between py-1.5 text-sm">
                  <span>{c.name} × {c.qty}</span>
                  <div className="flex items-center gap-3">
                    <span>{c.line_total} ؋</span>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => removeLine.mutate(c.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-between font-medium pt-2 border-t mt-2">
            <span>{t("memberships.totalDue")}</span><span>{total} ؋</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("common.close") || "Close"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------- Pay & exit ----------------------------- */

function CheckoutVisitDialog({ visit, onClose, onDone }: { visit: any; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [payment, setPayment] = useState<"cash" | "card" | "other">("cash");

  const { data: charges = [] } = useQuery({
    queryKey: ["visit-charges-checkout", visit.id],
    queryFn: async () => {
      const { data } = await (supabase as any).from("visit_charges")
        .select("id, kind, product_id, package_id, name, qty, unit_price, line_total")
        .eq("visit_id", visit.id).is("settled_sale_id", null);
      return data ?? [];
    },
  });

  const { data: feePreview } = useQuery({
    queryKey: ["entry-fee-checkout", visit.customer_id, visit.payment_due],
    queryFn: async () => {
      if (!visit.payment_due) return null;
      const { data } = await (supabase.rpc as any)("compute_entry_fee", { _customer_id: visit.customer_id });
      return data as { category: string; final: number; discount_name: string | null } | null;
    },
  });

  const entryAmt = visit.payment_due ? (feePreview?.final ?? 0) : 0;
  const tabTotal = (charges as any[]).reduce((s, l) => s + l.line_total, 0);
  const total = entryAmt + tabTotal;

  const settle = useMutation({
    mutationFn: async () => {
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      const { data: shift } = await supabase.from("cashbox_sessions").select("id")
        .eq("operator_id", user?.id ?? "").eq("status", "open").maybeSingle();

      const { data: sale, error: sErr } = await supabase.from("sales").insert({
        tenant_id: tenantId,
        customer_id: visit.customer_id,
        operator_id: user?.id,
        cashbox_session_id: shift?.id ?? null,
        subtotal: total, discount: 0, total,
        payment_method: payment, status: "completed",
        notes: `Exit checkout for visit ${visit.id.slice(0, 8)}`,
      } as any).select("id").single();
      if (sErr) throw sErr;

      const items: any[] = [];
      if (entryAmt > 0) {
        items.push({ sale_id: sale.id, tenant_id: tenantId, kind: "entry",
          qty: 1, unit_price: entryAmt, line_total: entryAmt });
      }
      for (const c of charges as any[]) {
        items.push({
          sale_id: sale.id, tenant_id: tenantId,
          kind: c.kind === "package" ? "membership" : "product",
          product_id: c.kind === "product" ? c.product_id : null,
          package_id: c.kind === "package" ? c.package_id : null,
          qty: c.qty, unit_price: c.unit_price, line_total: c.line_total,
        });
      }
      if (items.length) {
        const { error: iErr } = await supabase.from("sale_items").insert(items);
        if (iErr) throw iErr;
      }

      if ((charges as any[]).length) {
        await (supabase as any).from("visit_charges")
          .update({ settled_sale_id: sale.id })
          .in("id", (charges as any[]).map((c) => c.id));
      }

      const { error: vErr } = await supabase.from("visits")
        .update({ exit_time: new Date().toISOString(), payment_due: false })
        .eq("id", visit.id);
      if (vErr) throw vErr;

      return sale.id as string;
    },
    onSuccess: async (saleId) => {
      toast.success(t("pos.saleComplete"));
      try { await printSaleReceipt(saleId); } catch {}
      onDone();
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("visits.payAndExit")} · {visit.customers?.full_name ?? "—"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <ul className="divide-y border rounded-md">
            {entryAmt > 0 && (
              <li className="flex justify-between text-sm px-3 py-2">
                <span>{t("pos.entryLine")}{feePreview?.discount_name ? ` · ${feePreview.discount_name}` : ""}</span>
                <span>{entryAmt} ؋</span>
              </li>
            )}
            {(charges as any[]).map((c) => (
              <li key={c.id} className="flex justify-between text-sm px-3 py-2">
                <span>{c.name} × {c.qty}</span><span>{c.line_total} ؋</span>
              </li>
            ))}
            {entryAmt === 0 && (charges as any[]).length === 0 && (
              <li className="px-3 py-3 text-sm text-muted-foreground">{t("visits.nothingDue")}</li>
            )}
          </ul>
          <div className="space-y-1">
            <Label className="text-xs">{t("visits.paymentMethod")}</Label>
            <Select value={payment} onValueChange={(v) => setPayment(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">{t("pos.cash")}</SelectItem>
                <SelectItem value="card">{t("pos.card")}</SelectItem>
                <SelectItem value="other">{t("pos.otherPay")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-between font-bold border-t pt-2">
            <span>{t("memberships.totalDue")}</span><span>{total} ؋</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("common.cancel")}</Button>
          <Button onClick={() => settle.mutate()} disabled={settle.isPending || total <= 0}>
            <Receipt className="h-4 w-4 me-2" />{t("visits.payAndExit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
