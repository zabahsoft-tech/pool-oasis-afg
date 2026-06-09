import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { LogIn, LogOut, Search } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { MembershipBadge } from "@/components/MembershipBadge";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";

export default function Visits() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [selectedKey, setSelectedKey] = useState("");
  const [selectedLocker, setSelectedLocker] = useState("");
  const [useMembership, setUseMembership] = useState(true);

  const { data: activeMembership } = useQuery({
    queryKey: ["active-membership", selectedCustomer],
    queryFn: async () => {
      if (!selectedCustomer) return null;
      const { data } = await (supabase.rpc as any)("active_membership_for", {
        _customer_id: selectedCustomer,
      });
      if (!data?.id) return null;
      const { data: pkg } = await supabase
        .from("packages")
        .select("name, color")
        .eq("id", data.package_id)
        .maybeSingle();
      return { ...data, package: pkg };
    },
    enabled: !!selectedCustomer,
  });

  useEffect(() => { setUseMembership(!!activeMembership); }, [activeMembership]);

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
        .from("pool_keys")
        .select("id, key_code")
        .eq("status", "available")
        .order("key_code");
      if (error) throw error;
      return data ?? [];
    },
  });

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

  const checkIn = useMutation({
    mutationFn: async () => {
      if (!selectedCustomer || !selectedKey) throw new Error("Select customer and key");
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const { error } = await supabase.from("visits").insert({
        tenant_id: tenantId,
        customer_id: selectedCustomer,
        key_id: selectedKey,
        locker_id: selectedLocker || null,
        operator_id: user?.id,
        membership_id: useMembership && activeMembership?.id ? activeMembership.id : null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Checked in");
      setSelectedCustomer(""); setSelectedKey(""); setSelectedLocker(""); setSearch("");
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("visits.title")}</h1>

      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><LogIn className="h-4 w-4" /> {t("visits.checkIn")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1 md:col-span-2">
              <Label>{t("visits.selectCustomer")}</Label>
              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input className="ps-9" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              {search && (
                <div className="border rounded-lg max-h-48 overflow-auto bg-card">
                  {customers.filter((c) => !insideById.has(c.id)).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setSelectedCustomer(c.id); setSearch(c.full_name); }}
                      className={`w-full text-start px-3 py-2 hover:bg-accent text-sm ${selectedCustomer === c.id ? "bg-accent" : ""}`}
                    >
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
              <Select value={selectedKey} onValueChange={setSelectedKey}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {keys.map((k) => (<SelectItem key={k.id} value={k.id}>{k.key_code}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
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
            <div className="rounded-lg border p-3 flex items-center justify-between gap-3 bg-muted/30">
              <div className="flex items-center gap-3 min-w-0">
                <MembershipBadge customerId={selectedCustomer} size="md" />
                {!activeMembership && (
                  <span className="text-xs text-muted-foreground">{t("memberships.noActive")}</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeMembership ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-input"
                      checked={useMembership}
                      onChange={(e) => setUseMembership(e.target.checked)}
                    />
                    {t("memberships.useEntry")}
                  </label>
                ) : (
                  <SellMembershipDialog
                    customerId={selectedCustomer}
                    trigger={<Button size="sm" variant="outline">{t("memberships.sell")}</Button>}
                  />
                )}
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
