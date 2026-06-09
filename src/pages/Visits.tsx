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
import { toast } from "sonner";
import { LogIn, LogOut, Search, UserPlus, Plus, Trash2, Wallet, Receipt } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { MembershipBadge } from "@/components/MembershipBadge";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";
import { printSaleReceipt } from "@/lib/receipt";

type PayTiming = "entrance" | "exit" | "pos";

export default function Visits() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [keySearch, setKeySearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [selectedKey, setSelectedKey] = useState("");
  const [selectedLocker, setSelectedLocker] = useState("");
  const [useMembership, setUseMembership] = useState(true);
  const [payTiming, setPayTiming] = useState<PayTiming>("entrance");

  // Quick-create customer
  const [quickOpen, setQuickOpen] = useState(false);
  const [quick, setQuick] = useState({ full_name: "", phone: "", gender: "male", entry_category: "" });

  // Per-visit dialogs
  const [tabFor, setTabFor] = useState<any | null>(null);
  const [checkoutFor, setCheckoutFor] = useState<any | null>(null);

  const { data: activeMembership } = useQuery({
    queryKey: ["active-membership", selectedCustomer],
    queryFn: async () => {
      if (!selectedCustomer) return null;
      const { data } = await (supabase.rpc as any)("active_membership_for", { _customer_id: selectedCustomer });
      if (!data?.id) return null;
      const { data: pkg } = await supabase.from("packages").select("name, color").eq("id", data.package_id).maybeSingle();
      return { ...data, package: pkg };
    },
    enabled: !!selectedCustomer,
  });

  useEffect(() => { setUseMembership(!!activeMembership); }, [activeMembership]);

  const { data: feePreview } = useQuery({
    queryKey: ["entry-fee", selectedCustomer],
    queryFn: async () => {
      if (!selectedCustomer) return null;
      const { data, error } = await (supabase.rpc as any)("compute_entry_fee", { _customer_id: selectedCustomer });
      if (error) throw error;
      return data as { category: string; base: number; discount_percent: number; discount_name: string | null; final: number };
    },
    enabled: !!selectedCustomer,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ["customers-light", search],
    queryFn: async () => {
      let q = supabase.from("customers").select("id, member_code, full_name, phone").eq("status", "active").limit(50);
      if (search.trim()) q = q.or(`full_name.ilike.%${search}%,member_code.ilike.%${search}%,phone.ilike.%${search}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: keys = [] } = useQuery({
    queryKey: ["available-keys"],
    queryFn: async () => {
      const { data, error } = await supabase.from("pool_keys").select("id, key_code").eq("status", "available").order("key_code");
      if (error) throw error;
      return data ?? [];
    },
  });

  const filteredKeys = useMemo(() => {
    const q = keySearch.trim().toLowerCase();
    if (!q) return keys.slice(0, 60);
    return keys.filter((k: any) => k.key_code.toLowerCase().includes(q)).slice(0, 60);
  }, [keys, keySearch]);

  const { data: lockers = [] } = useQuery({
    queryKey: ["available-lockers"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("lockers").select("id, code, zone").eq("status", "available").order("code");
      return data ?? [];
    },
  });

  const { data: open = [] } = useQuery({
    queryKey: ["open-visits"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visits")
        .select("id, entry_time, customer_id, key_id, payment_due, membership_id, customers(full_name, member_code), pool_keys(key_code)")
        .is("exit_time", null)
        .order("entry_time", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 30_000,
  });

  // Open tab charges across all open visits (for badge)
  const { data: openCharges = [] } = useQuery({
    queryKey: ["open-tab-charges"],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("visit_charges")
        .select("id, visit_id, line_total")
        .is("settled_sale_id", null);
      return data ?? [];
    },
    refetchInterval: 30_000,
  });

  const tabByVisit = useMemo(() => {
    const m = new Map<string, { count: number; total: number }>();
    for (const c of openCharges as any[]) {
      const e = m.get(c.visit_id) ?? { count: 0, total: 0 };
      e.count += 1; e.total += c.line_total;
      m.set(c.visit_id, e);
    }
    return m;
  }, [openCharges]);

  const createCustomer = useMutation({
    mutationFn: async () => {
      if (!quick.full_name.trim()) throw new Error("name required");
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const member_code = "C-" + String(Math.floor(1000 + Math.random() * 9000));
      const { data, error } = await supabase.from("customers").insert({
        tenant_id: tenantId, member_code,
        full_name: quick.full_name.trim(), phone: quick.phone.trim() || null,
        gender: quick.gender, entry_category: quick.entry_category || null, status: "active",
      } as any).select("id, full_name").single();
      if (error) throw error;
      return data;
    },
    onSuccess: (c: any) => {
      toast.success("Customer created");
      setQuickOpen(false);
      setQuick({ full_name: "", phone: "", gender: "male", entry_category: "" });
      setSelectedCustomer(c.id); setSearch(c.full_name);
      qc.invalidateQueries({ queryKey: ["customers-light"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const checkIn = useMutation({
    mutationFn: async () => {
      if (!selectedCustomer || !selectedKey) throw new Error("Select customer and key");
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");

      const willUseMembership = useMembership && !!activeMembership?.id;
      const fee = feePreview?.final ?? 0;
      const needsCharge = !willUseMembership && fee > 0;

      let createdSaleId: string | null = null;

      // Pay at entrance -> create sale immediately
      if (needsCharge && payTiming === "entrance") {
        const { data: shift } = await supabase
          .from("cashbox_sessions").select("id")
          .eq("operator_id", user?.id ?? "").eq("status", "open").maybeSingle();

        const { data: sale, error: sErr } = await supabase.from("sales").insert({
          tenant_id: tenantId,
          customer_id: selectedCustomer,
          operator_id: user?.id,
          cashbox_session_id: shift?.id ?? null,
          subtotal: fee, discount: 0, total: fee,
          payment_method: "cash", status: "completed",
          notes: `Entrance (${feePreview?.category})${feePreview?.discount_name ? " - " + feePreview.discount_name : ""}`,
        } as any).select("id").single();
        if (sErr) throw sErr;
        createdSaleId = sale.id;

        const { error: iErr } = await supabase.from("sale_items").insert({
          sale_id: sale.id, tenant_id: tenantId, kind: "entry",
          qty: 1, unit_price: fee, line_total: fee,
        } as any);
        if (iErr) throw iErr;
      }

      const { error } = await supabase.from("visits").insert({
        tenant_id: tenantId,
        customer_id: selectedCustomer,
        key_id: selectedKey,
        locker_id: selectedLocker || null,
        operator_id: user?.id,
        membership_id: willUseMembership ? activeMembership.id : null,
        payment_due: needsCharge && payTiming === "exit",
      } as any);
      if (error) throw error;

      return createdSaleId;
    },
    onSuccess: async (saleId) => {
      toast.success("Checked in");
      setSelectedCustomer(""); setSelectedKey(""); setSelectedLocker("");
      setSearch(""); setKeySearch(""); setPayTiming("entrance");
      if (saleId) { try { await printSaleReceipt(saleId); } catch {} }
      qc.invalidateQueries({ queryKey: ["open-visits"] });
      qc.invalidateQueries({ queryKey: ["available-keys"] });
      qc.invalidateQueries({ queryKey: ["available-lockers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["active-membership"] });
      qc.invalidateQueries({ queryKey: ["pending-pay-later"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const exitWithoutCharge = useMutation({
    mutationFn: async (id: string) => {
      // Safety: refuse if visit still owes (pay-later flag or unsettled charges)
      const { data: v } = await supabase
        .from("visits").select("payment_due").eq("id", id).maybeSingle();
      if ((v as any)?.payment_due) throw new Error(t("visits.cannotExitOwes"));
      const { data: ch } = await (supabase as any)
        .from("visit_charges").select("id").eq("visit_id", id).is("settled_sale_id", null).limit(1);
      if ((ch as any[])?.length) throw new Error(t("visits.cannotExitOwes"));
      const { error } = await supabase.from("visits").update({ exit_time: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Checked out");
      qc.invalidateQueries({ queryKey: ["open-visits"] });
      qc.invalidateQueries({ queryKey: ["available-keys"] });
      qc.invalidateQueries({ queryKey: ["open-tab-charges"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const insideById = useMemo(() => new Set(open.map((v) => v.customer_id)), [open]);
  const showFee = !!selectedCustomer && !(useMembership && activeMembership);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("visits.title")}</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <LogIn className="h-4 w-4" /> {t("visits.checkIn")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1 md:col-span-2">
              <div className="flex items-center justify-between">
                <Label>{t("visits.selectCustomer")}</Label>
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
                <Input className="ps-9" placeholder={t("common.search")} value={search} onChange={(e) => { setSearch(e.target.value); setSelectedCustomer(""); }} />
              </div>
              {search && !selectedCustomer && (
                <div className="border rounded-lg max-h-48 overflow-auto bg-card">
                  {customers.filter((c) => !insideById.has(c.id)).map((c) => (
                    <button key={c.id} type="button"
                      onClick={() => { setSelectedCustomer(c.id); setSearch(c.full_name); }}
                      className="w-full text-start px-3 py-2 hover:bg-accent text-sm">
                      <div className="font-medium">{c.full_name}</div>
                      <div className="text-xs text-muted-foreground">{c.member_code} · {c.phone ?? "—"}</div>
                    </button>
                  ))}
                  {customers.length === 0 && <div className="p-3 text-sm text-muted-foreground">—</div>}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label>{t("visits.selectKey")}</Label>
              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input className="ps-9" placeholder={t("visits.searchKey")} value={keySearch}
                  onChange={(e) => { setKeySearch(e.target.value); setSelectedKey(""); }} />
              </div>
              {(keySearch || !selectedKey) && (
                <div className="border rounded-lg max-h-40 overflow-auto bg-card">
                  {filteredKeys.length === 0 ? (
                    <div className="p-3 text-sm text-muted-foreground">—</div>
                  ) : (
                    <div className="grid grid-cols-3 gap-1 p-2">
                      {filteredKeys.map((k: any) => (
                        <button key={k.id} type="button"
                          onClick={() => { setSelectedKey(k.id); setKeySearch(k.key_code); }}
                          className={`px-2 py-1.5 text-xs rounded border text-center hover:bg-accent ${selectedKey === k.id ? "bg-primary text-primary-foreground border-primary" : ""}`}>
                          {k.key_code}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1 md:col-start-3">
              <Label>{t("visits.selectLocker")}</Label>
              <Select value={selectedLocker || "none"} onValueChange={(v) => setSelectedLocker(v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {lockers.map((l: any) => (
                    <SelectItem key={l.id} value={l.id}>{l.code} · {t(`lockers.zone_${l.zone}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedCustomer && (
            <div className="rounded-lg border p-3 flex items-center justify-between gap-3 bg-muted/30 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <MembershipBadge customerId={selectedCustomer} size="md" />
                {!activeMembership && (
                  <span className="text-xs text-muted-foreground">{t("memberships.noActive")}</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeMembership ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 rounded border-input"
                      checked={useMembership} onChange={(e) => setUseMembership(e.target.checked)} />
                    {t("memberships.useEntry")}
                  </label>
                ) : (
                  <SellMembershipDialog customerId={selectedCustomer}
                    trigger={<Button size="sm" variant="outline">{t("memberships.sell")}</Button>} />
                )}
              </div>
            </div>
          )}

          {showFee && feePreview && (
            <div className="rounded-lg border p-3 space-y-3 bg-card">
              <div className="text-sm">
                <div className="font-medium">
                  {t("visits.entryFee")}: {feePreview.final}
                  {feePreview.discount_percent > 0 && (
                    <span className="text-xs text-muted-foreground ms-2 line-through">{feePreview.base}</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t(`entryFees.cat_${feePreview.category}`)}
                  {feePreview.discount_percent > 0 && (
                    <> · -{feePreview.discount_percent}% {feePreview.discount_name}</>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("visits.payTiming")}</Label>
                <RadioGroup value={payTiming} onValueChange={(v) => setPayTiming(v as PayTiming)} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(["entrance", "exit", "pos"] as PayTiming[]).map((opt) => (
                    <label key={opt} className={`flex items-center gap-2 rounded-md border px-3 py-2 cursor-pointer text-sm ${payTiming === opt ? "border-primary bg-primary/5" : ""}`}>
                      <RadioGroupItem value={opt} />
                      <span>{t(opt === "entrance" ? "visits.payAtEntrance" : opt === "exit" ? "visits.payAtExit" : "visits.payAtPosLater")}</span>
                    </label>
                  ))}
                </RadioGroup>
              </div>
            </div>
          )}

          <Button onClick={() => checkIn.mutate()} disabled={!selectedCustomer || !selectedKey || checkIn.isPending}>
            <LogIn className="h-4 w-4 me-2" /> {t("visits.checkIn")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("visits.currentInside")} ({open.length})</CardTitle></CardHeader>
        <CardContent>
          {open.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("visits.noOne")}</p>
          ) : (
            <ul className="divide-y">
              {open.map((v: any) => {
                const minutes = Math.floor((Date.now() - new Date(v.entry_time).getTime()) / 60000);
                const tab = tabByVisit.get(v.id);
                const owes = !!v.payment_due || !!tab;
                return (
                  <li key={v.id} className="flex items-center justify-between py-3 gap-2 flex-wrap">
                    <div className="min-w-0">
                      <div className="font-medium flex items-center gap-2 flex-wrap">
                        {v.customers?.full_name ?? "—"}
                        {v.payment_due && <Badge variant="outline" className="text-amber-600 border-amber-500/50">{t("visits.paymentDue")}</Badge>}
                        {tab && <Badge variant="secondary">{t("visits.tab")}: {tab.total} ؋</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t("keys.code")}: {v.pool_keys?.key_code ?? "—"} · {minutes} {t("common.minutes")}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setTabFor(v)}>
                        <Plus className="h-4 w-4 me-1" />{t("visits.addToTab")}
                      </Button>
                      {owes ? (
                        <Button size="sm" onClick={() => setCheckoutFor(v)}>
                          <Wallet className="h-4 w-4 me-2" />{t("visits.payAndExit")}
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => exitWithoutCharge.mutate(v.id)}>
                          <LogOut className="h-4 w-4 me-2" />{t("visits.checkOut")}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {tabFor && (
        <AddToTabDialog visit={tabFor} onClose={() => setTabFor(null)} onSaved={() => {
          qc.invalidateQueries({ queryKey: ["open-tab-charges"] });
        }} />
      )}
      {checkoutFor && (
        <CheckoutVisitDialog visit={checkoutFor} onClose={() => setCheckoutFor(null)} onDone={() => {
          qc.invalidateQueries({ queryKey: ["open-visits"] });
          qc.invalidateQueries({ queryKey: ["open-tab-charges"] });
          qc.invalidateQueries({ queryKey: ["available-keys"] });
          qc.invalidateQueries({ queryKey: ["dashboard"] });
          qc.invalidateQueries({ queryKey: ["pending-pay-later"] });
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
