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
import { toast } from "sonner";
import { LogIn, LogOut, Search, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { MembershipBadge } from "@/components/MembershipBadge";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";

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
  const [chargeAtPos, setChargeAtPos] = useState(false);

  // Quick-create customer
  const [quickOpen, setQuickOpen] = useState(false);
  const [quick, setQuick] = useState({ full_name: "", phone: "", gender: "male", entry_category: "" });

  const { data: activeMembership } = useQuery({
    queryKey: ["active-membership", selectedCustomer],
    queryFn: async () => {
      if (!selectedCustomer) return null;
      const { data } = await (supabase.rpc as any)("active_membership_for", {
        _customer_id: selectedCustomer,
      });
      if (!data?.id) return null;
      const { data: pkg } = await supabase
        .from("packages").select("name, color").eq("id", data.package_id).maybeSingle();
      return { ...data, package: pkg };
    },
    enabled: !!selectedCustomer,
  });

  useEffect(() => { setUseMembership(!!activeMembership); }, [activeMembership]);

  // Live fee preview when no membership is being used
  const { data: feePreview } = useQuery({
    queryKey: ["entry-fee", selectedCustomer],
    queryFn: async () => {
      if (!selectedCustomer) return null;
      const { data, error } = await (supabase.rpc as any)("compute_entry_fee", {
        _customer_id: selectedCustomer,
      });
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
      const { data, error } = await supabase
        .from("pool_keys").select("id, key_code").eq("status", "available").order("key_code");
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
      const { data } = await (supabase as any).from("lockers")
        .select("id, code, zone").eq("status", "available").order("code");
      return data ?? [];
    },
  });

  const { data: open = [] } = useQuery({
    queryKey: ["open-visits"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visits")
        .select("id, entry_time, customer_id, key_id, customers(full_name, member_code), pool_keys(key_code)")
        .is("exit_time", null)
        .order("entry_time", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 30_000,
  });

  const createCustomer = useMutation({
    mutationFn: async () => {
      if (!quick.full_name.trim()) throw new Error("name required");
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const member_code = "C-" + String(Math.floor(1000 + Math.random() * 9000));
      const { data, error } = await supabase.from("customers").insert({
        tenant_id: tenantId,
        member_code,
        full_name: quick.full_name.trim(),
        phone: quick.phone.trim() || null,
        gender: quick.gender,
        entry_category: quick.entry_category || null,
        status: "active",
      } as any).select("id, full_name").single();
      if (error) throw error;
      return data;
    },
    onSuccess: (c: any) => {
      toast.success("Customer created");
      setQuickOpen(false);
      setQuick({ full_name: "", phone: "", gender: "male", entry_category: "" });
      setSelectedCustomer(c.id);
      setSearch(c.full_name);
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

      // If no membership covers entry and there is a non-zero fee, create a POS sale.
      if (!willUseMembership && fee > 0 && !chargeAtPos) {
        // Attach to operator's open shift if any
        const { data: shift } = await supabase
          .from("cashbox_sessions")
          .select("id")
          .eq("operator_id", user?.id ?? "")
          .eq("status", "open")
          .maybeSingle();

        const { data: sale, error: sErr } = await supabase.from("sales").insert({
          tenant_id: tenantId,
          customer_id: selectedCustomer,
          operator_id: user?.id,
          cashbox_session_id: shift?.id ?? null,
          subtotal: fee,
          discount: 0,
          total: fee,
          payment_method: "cash",
          status: "completed",
          notes: `Entrance (${feePreview?.category})${feePreview?.discount_name ? " - " + feePreview.discount_name : ""}`,
        } as any).select("id").single();
        if (sErr) throw sErr;

        const { error: iErr } = await supabase.from("sale_items").insert({
          sale_id: sale.id,
          tenant_id: tenantId,
          kind: "entry",
          qty: 1,
          unit_price: fee,
          line_total: fee,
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
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Checked in");
      setSelectedCustomer(""); setSelectedKey(""); setSelectedLocker(""); setSearch(""); setKeySearch(""); setChargeAtPos(false);
      qc.invalidateQueries({ queryKey: ["open-visits"] });
      qc.invalidateQueries({ queryKey: ["available-keys"] });
      qc.invalidateQueries({ queryKey: ["available-lockers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["active-membership"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const checkOut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("visits").update({ exit_time: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Checked out");
      qc.invalidateQueries({ queryKey: ["open-visits"] });
      qc.invalidateQueries({ queryKey: ["available-keys"] });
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
            {/* Customer search + quick create */}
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

            {/* Searchable key */}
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
            <div className="rounded-lg border p-3 flex items-center justify-between gap-3 bg-card">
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
              <label className="flex items-center gap-2 text-sm shrink-0">
                <input type="checkbox" className="h-4 w-4 rounded border-input"
                  checked={chargeAtPos} onChange={(e) => setChargeAtPos(e.target.checked)} />
                {t("visits.chargeAtPos")}
              </label>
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
                return (
                  <li key={v.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="font-medium">{v.customers?.full_name ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">
                        {t("keys.code")}: {v.pool_keys?.key_code ?? "—"} · {minutes} {t("common.minutes")}
                      </div>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => checkOut.mutate(v.id)}>
                      <LogOut className="h-4 w-4 me-2" /> {t("visits.checkOut")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
