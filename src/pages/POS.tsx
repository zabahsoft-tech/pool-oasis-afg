import { useActivePackages } from "@/hooks/useActivePackages";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Minus, Trash2, ShoppingCart, Wallet, Lock, Unlock, Printer, KeyRound, Search, AlertTriangle, Package as PackageIcon, Boxes, Receipt } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { printSaleReceipt } from "@/lib/receipt";

type CartLine = {
  key: string;
  kind: "product" | "membership" | "entry";
  refId: string | null;
  name: string;
  qty: number;
  unit_price: number;
};

export default function POS() {
  const { t } = useTranslation();
  const { user, tenant } = useAuth();
  const qc = useQueryClient();
  const [lastSaleId, setLastSaleId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState<string>("");
  const { data: ownedPackages } = useActivePackages(customerId || null);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "other">("cash");
  const [discount, setDiscount] = useState(0);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [openShiftDlg, setOpenShiftDlg] = useState(false);
  const [closeShiftDlg, setCloseShiftDlg] = useState(false);
  const [floatAmt, setFloatAmt] = useState(0);
  const [closingAmt, setClosingAmt] = useState(0);
  const [keyCode, setKeyCode] = useState("");
  const [keyHint, setKeyHint] = useState<{ code: string; source: "open" | "last" } | null>(null);
  const [openVisit, setOpenVisit] = useState<{ id: string; payment_due: boolean } | null>(null);
  const [tabChargeIds, setTabChargeIds] = useState<string[]>([]);

  const { data: shift } = useQuery({
    queryKey: ["my-shift", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("cashbox_sessions")
        .select("*")
        .eq("operator_id", user!.id)
        .eq("status", "open")
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: products = [] } = useQuery({
    queryKey: ["pos-products"],
    queryFn: async () => {
      const { data } = await supabase
        .from("products")
        .select("id, name, price, stock_qty, category")
        .eq("active", true)
        .order("name");
      return data ?? [];
    },
  });

  const { data: packages = [] } = useQuery({
    queryKey: ["pos-packages"],
    queryFn: async () => {
      const { data } = await supabase
        .from("packages")
        .select("id, name, price, type, entries_included, duration_days")
        .eq("active", true)
        .order("name");
      return data ?? [];
    },
  });

  const { data: customers = [] } = useQuery({
    queryKey: ["pos-customers", search],
    queryFn: async () => {
      let q = supabase.from("customers").select("id, full_name, phone, member_code").eq("status", "active").limit(20);
      if (search) q = q.or(`full_name.ilike.%${search}%,phone.ilike.%${search}%,member_code.ilike.%${search}%`);
      const { data } = await q;
      return data ?? [];
    },
  });

  const { data: selectedCustomer } = useQuery({
    queryKey: ["pos-customer-by-id", customerId],
    queryFn: async () => {
      if (!customerId) return null;
      const { data } = await supabase
        .from("customers").select("id, full_name, phone, member_code").eq("id", customerId).maybeSingle();
      return data;
    },
    enabled: !!customerId,
  });

  const { data: shiftSales = [] } = useQuery({
    queryKey: ["shift-sales", shift?.id],
    queryFn: async () => {
      if (!shift) return [];
      const { data } = await supabase
        .from("sales")
        .select("id, total, payment_method, status, created_at, customers(full_name)")
        .eq("cashbox_session_id", shift.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!shift,
  });

  // All open visits that owe money (pay-later flag OR open tab charges)
  const { data: pendingPayLater = [] } = useQuery({
    queryKey: ["pending-pay-later"],
    queryFn: async () => {
      const { data: visits } = await supabase
        .from("visits")
        .select("id, payment_due, customers(full_name), pool_keys(key_code)")
        .is("exit_time", null);
      const v = (visits ?? []) as any[];
      const ids = v.map((x) => x.id);
      let tabIds = new Set<string>();
      if (ids.length) {
        const { data: charges } = await (supabase as any)
          .from("visit_charges")
          .select("visit_id")
          .is("settled_sale_id", null)
          .in("visit_id", ids);
        tabIds = new Set((charges ?? []).map((c: any) => c.visit_id));
      }
      return v.filter((x) => x.payment_due || tabIds.has(x.id));
    },
    refetchInterval: 30_000,
  });

  const subtotal = useMemo(() => cart.reduce((s, l) => s + l.qty * l.unit_price, 0), [cart]);
  const total = Math.max(0, subtotal - (discount || 0));
  const hasMembershipLine = cart.some((l) => l.kind === "membership");

  const addProduct = (p: any) => {
    setCart((c) => {
      const k = `product:${p.id}`;
      const existing = c.find((l) => l.key === k);
      if (existing) return c.map((l) => (l.key === k ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { key: k, kind: "product", refId: p.id, name: p.name, qty: 1, unit_price: p.price }];
    });
  };
  const addPackage = (p: any) => {
    if (ownedPackages?.has(p.id)) { toast.error(t("memberships.packageAlreadyActive")); return; }
    setCart((c) => {
      if (c.some((l) => l.kind === "membership" && l.refId === p.id)) return c;
      const k = `membership:${p.id}:${Date.now()}`;
      return [...c, { key: k, kind: "membership", refId: p.id, name: `${p.name} (${t("memberships.title").toLowerCase()})`, qty: 1, unit_price: p.price }];
    });
  };
  const bump = (k: string, delta: number) =>
    setCart((c) => c.map((l) => (l.key === k ? { ...l, qty: Math.max(1, l.qty + delta) } : l)));
  const remove = (k: string) => setCart((c) => c.filter((l) => l.key !== k));

  const addEntryLine = (label: string, amount: number) => {
    setCart((c) => {
      if (c.some((l) => l.kind === "entry")) return c;
      return [...c, { key: `entry:${Date.now()}`, kind: "entry", refId: null, name: label, qty: 1, unit_price: amount }];
    });
  };

  const lookupKey = async (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
    if (!tenantId) return;
    const { data: key } = await supabase
      .from("pool_keys")
      .select("id, key_code")
      .eq("tenant_id", tenantId)
      .ilike("key_code", code)
      .maybeSingle();
    if (!key) {
      toast.error(t("pos.keyNotFound"));
      return;
    }
    // 1) open visit?
    const { data: visit } = await supabase
      .from("visits")
      .select("id, customer_id, membership_id, payment_due, customers(id, full_name)")
      .eq("key_id", key.id)
      .is("exit_time", null)
      .order("entry_time", { ascending: false })
      .limit(1)
      .maybeSingle();
    let custId: string | null = visit?.customer_id ?? null;
    let source: "open" | "last" = "open";
    const hasMembership = !!visit?.membership_id;
    if (!custId) {
      source = "last";
      const { data: assign } = await supabase
        .from("key_assignments")
        .select("customer_id")
        .order("assigned_at", { ascending: false })
        .eq("key_id", key.id)
        .limit(1)
        .maybeSingle();
      custId = assign?.customer_id ?? null;
    }
    if (!custId) {
      toast.error(t("pos.keyNotFound"));
      return;
    }
    setCustomerId(custId);
    setKeyHint({ code: key.key_code, source });
    setOpenVisit(visit ? { id: (visit as any).id, payment_due: !!(visit as any).payment_due } : null);
    setTabChargeIds([]);

    if (source === "open" && visit) {
      // Auto-add open tab lines
      const { data: charges } = await supabase
        .from("visit_charges" as any)
        .select("id, kind, product_id, package_id, name, qty, unit_price")
        .eq("visit_id", (visit as any).id)
        .is("settled_sale_id", null);
      const ids: string[] = [];
      for (const ch of (charges ?? []) as any[]) {
        ids.push(ch.id);
        setCart((c) => [...c, {
          key: `tab:${ch.id}`,
          kind: ch.kind === "package" ? "membership" : "product",
          refId: ch.product_id ?? ch.package_id ?? null,
          name: ch.name,
          qty: ch.qty,
          unit_price: ch.unit_price,
        }]);
      }
      setTabChargeIds(ids);

      // Auto-add deferred entry fee
      if ((visit as any).payment_due || !hasMembership) {
        const { data: fee } = await (supabase.rpc as any)("compute_entry_fee", { _customer_id: custId });
        const finalAmt = (fee as any)?.final ?? 0;
        if (finalAmt > 0 && ((visit as any).payment_due || !hasMembership)) {
          const cat = (fee as any)?.category;
          const discName = (fee as any)?.discount_name;
          const label = `${t("pos.entryLine")} — ${t(`entryFees.cat_${cat}`)}${discName ? ` · ${discName}` : ""}`;
          addEntryLine(label, finalAmt);
        }
      }
    }
    if ((visit as any)?.payment_due) {
      toast.warning(t("pos.payLaterScanned"), { duration: 6000 });
    }
    setKeyCode("");
  };



  const openShift = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("open_shift", { _opening_float: floatAmt || 0 });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("pos.shiftOpened"));
      setOpenShiftDlg(false);
      setFloatAmt(0);
      qc.invalidateQueries({ queryKey: ["my-shift"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const closeShift = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase.rpc as any)("close_shift", {
        _session_id: shift!.id,
        _closing_amount: closingAmt || 0,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data: any) => {
      const v = data?.variance ?? 0;
      toast.success(`${t("pos.shiftClosed")} · ${t("pos.variance")}: ${v} ؋`);
      setCloseShiftDlg(false);
      setClosingAmt(0);
      qc.invalidateQueries({ queryKey: ["my-shift"] });
      qc.invalidateQueries({ queryKey: ["shift-sales"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const checkout = useMutation({
    mutationFn: async () => {
      if (!shift) throw new Error(t("pos.noShift"));
      if (cart.length === 0) throw new Error("Empty cart");
      if (hasMembershipLine && !customerId) throw new Error(t("pos.membershipNeedsCustomer"));

      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      const { data: sale, error: se } = await supabase
        .from("sales")
        .insert({
          tenant_id: tenantId,
          customer_id: customerId || null,
          cashbox_session_id: shift.id,
          operator_id: user!.id,
          subtotal,
          discount: discount || 0,
          total,
          payment_method: paymentMethod,
        })
        .select()
        .single();
      if (se) throw se;

      const items = cart.map((l) => ({
        sale_id: sale.id,
        tenant_id: tenantId,
        kind: l.kind,
        product_id: l.kind === "product" ? l.refId : null,
        package_id: l.kind === "membership" ? l.refId : null,
        qty: l.qty,
        unit_price: l.unit_price,
        line_total: l.qty * l.unit_price,
      }));
      const { error: ie } = await supabase.from("sale_items").insert(items);
      if (ie) throw ie;

      // Settle any tab charges that were rolled into this sale
      if (tabChargeIds.length) {
        await supabase.from("visit_charges" as any)
          .update({ settled_sale_id: sale.id })
          .in("id", tabChargeIds);
      }
      // Clear payment_due flag if entry was paid
      if (openVisit?.payment_due && cart.some((l) => l.kind === "entry")) {
        await supabase.from("visits").update({ payment_due: false }).eq("id", openVisit.id);
      }
      return sale.id as string;
    },
    onSuccess: async (saleId) => {
      toast.success(t("pos.saleComplete"));
      setLastSaleId(saleId);
      setCart([]);
      setDiscount(0);
      setCustomerId("");
      setKeyHint(null);
      setOpenVisit(null);
      setTabChargeIds([]);
      try { await printSaleReceipt(saleId); } catch {}
      qc.invalidateQueries({ queryKey: ["shift-sales"] });
      qc.invalidateQueries({ queryKey: ["pos-products"] });
      qc.invalidateQueries({ queryKey: ["open-visits"] });
      qc.invalidateQueries({ queryKey: ["pending-pay-later"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const voidSale = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sales").update({ status: "voided" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("pos.voided"));
      qc.invalidateQueries({ queryKey: ["shift-sales"] });
      qc.invalidateQueries({ queryKey: ["pos-products"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filteredProducts = products.filter((p: any) =>
    !search ? true : p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Sticky top bar */}
      <div className="sticky top-0 z-20 -mx-4 px-4 py-3 backdrop-blur-md bg-background/70 border-b flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary to-primary/60 text-primary-foreground grid place-items-center shadow-sm">
            <Receipt className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-none">{t("pos.title")}</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {shift ? `${t("pos.shiftOpenSince")} ${new Date(shift.opened_at).toLocaleTimeString()}` : t("pos.noShift")}
            </p>
          </div>
        </div>
        {shift ? (
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {t("pos.openingFloat")}: {shift.opening_float} ؋
            </Badge>
            <Button size="sm" variant="outline" onClick={() => setCloseShiftDlg(true)}>
              <Lock className="h-4 w-4 me-2" />{t("pos.closeShift")}
            </Button>
          </div>
        ) : (
          <Button onClick={() => setOpenShiftDlg(true)}>
            <Unlock className="h-4 w-4 me-2" />{t("pos.openShift")}
          </Button>
        )}
      </div>

      {(pendingPayLater as any[]).length > 0 && (
        <Alert variant="destructive" className="border-amber-500/60 bg-amber-500/10 text-amber-900 dark:text-amber-200 [&>svg]:text-amber-600">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="flex items-center gap-2">
            {t("pos.payLaterAlertTitle")}
            <Badge variant="outline" className="border-amber-500/60">
              {t("pos.payLaterCount", { count: (pendingPayLater as any[]).length })}
            </Badge>
          </AlertTitle>
          <AlertDescription>
            <div className="text-xs opacity-90 mb-2">{t("pos.payLaterAlertHint")}</div>
            <ul className="flex flex-wrap gap-1.5">
              {(pendingPayLater as any[]).slice(0, 12).map((v) => (
                <li key={v.id}>
                  <Badge variant="secondary" className="gap-1">
                    <KeyRound className="h-3 w-3" />
                    {v.pool_keys?.key_code ?? "—"} · {v.customers?.full_name ?? "—"}
                  </Badge>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}


      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <KeyRound className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
              <Input
                className="ps-9 h-11 border-primary/30 focus-visible:ring-primary/40 bg-primary/[0.03]"
                placeholder={t("pos.searchKey")}
                value={keyCode}
                onChange={(e) => setKeyCode(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); lookupKey(keyCode); } }}
                autoFocus
              />
            </div>
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="ps-9 h-11" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>


          <Tabs defaultValue="products" className="space-y-3">
            <TabsList className="grid grid-cols-2 w-full sm:w-auto">
              <TabsTrigger value="products" className="gap-2">
                <Boxes className="h-4 w-4" />{t("products.title")}
                <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{filteredProducts.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="packages" className="gap-2">
                <PackageIcon className="h-4 w-4" />{t("packages.title")}
                <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{packages.length}</Badge>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="products" className="mt-0">
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {filteredProducts.length === 0 ? (
                  <p className="text-sm text-muted-foreground col-span-full text-center py-8">—</p>
                ) : filteredProducts.map((p: any) => {
                  const low = p.stock_qty != null && p.stock_qty <= 5;
                  const out = p.stock_qty != null && p.stock_qty <= 0;
                  return (
                    <button key={p.id} type="button" onClick={() => addProduct(p)}
                      className="group relative text-start rounded-xl border bg-card p-3 hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                      disabled={out}>
                      <div className="text-sm font-medium truncate">{p.name}</div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm font-semibold text-primary">{p.price} ؋</span>
                        {p.stock_qty != null && (
                          <Badge variant={out ? "destructive" : low ? "outline" : "secondary"} className={`h-5 px-1.5 text-[10px] ${low && !out ? "border-amber-500/60 text-amber-700 dark:text-amber-300" : ""}`}>
                            ×{p.stock_qty}
                          </Badge>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </TabsContent>

            <TabsContent value="packages" className="mt-0">
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {packages.length === 0 ? (
                  <p className="text-sm text-muted-foreground col-span-full text-center py-8">—</p>
                ) : packages.map((p: any) => {
                  const isOwned = ownedPackages?.has(p.id);
                  const until = ownedPackages?.get(p.id);
                  return (
                  <button key={p.id} type="button" disabled={isOwned} onClick={() => addPackage(p)}
                    className="group text-start rounded-xl border bg-gradient-to-br from-primary/5 to-transparent p-3 hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 transition-all disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:shadow-none">
                    <div className="flex items-center gap-2 mb-1">
                      <PackageIcon className="h-3.5 w-3.5 text-primary" />
                      <div className="text-sm font-medium truncate">{p.name}</div>
                    </div>
                    <div className="text-sm font-semibold text-primary mt-1">{p.price} ؋</div>
                    {isOwned && (
                      <Badge variant="secondary" className="mt-1.5 text-[10px]">
                        {t("memberships.assignedToCustomer")}{until ? ` · ${t("memberships.until")} ${new Date(until).toLocaleDateString()}` : ""}
                      </Badge>
                    )}
                  </button>
                  );
                })}
              </div>
            </TabsContent>
          </Tabs>
        </div>


        <div className="lg:col-span-2 space-y-4 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pe-1">
          <Card className="border-primary/20 shadow-sm">
            <CardHeader className="pb-3 bg-gradient-to-br from-primary/[0.06] to-transparent rounded-t-lg">
              <CardTitle className="text-base flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-primary" />{t("pos.cart")}
                {cart.length > 0 && <Badge variant="secondary" className="ms-auto">{cart.length}</Badge>}
              </CardTitle>

            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label>{t("pos.customer")}</Label>
                <Select value={customerId || "walkin"} onValueChange={(v) => { setCustomerId(v === "walkin" ? "" : v); if (v === "walkin") setKeyHint(null); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="walkin">{t("memberships.walkIn")}</SelectItem>
                    {selectedCustomer && !customers.find((c: any) => c.id === selectedCustomer.id) && (
                      <SelectItem value={selectedCustomer.id}>
                        {selectedCustomer.full_name} {selectedCustomer.phone ? `· ${selectedCustomer.phone}` : ""}
                      </SelectItem>
                    )}
                    {customers.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.full_name} {c.phone ? `· ${c.phone}` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {keyHint && (
                  <div className="flex items-center gap-2 text-xs">
                    <Badge variant="secondary" className="gap-1"><KeyRound className="h-3 w-3" />{keyHint.code}</Badge>
                    <span className="text-muted-foreground">
                      {keyHint.source === "open" ? t("pos.keyOpenVisit") : t("pos.keyLastHolder")}
                    </span>
                  </div>
                )}
              </div>

              {openVisit?.payment_due && (
                <Alert variant="destructive" className="border-amber-500/60 bg-amber-500/10 text-amber-900 dark:text-amber-200 [&>svg]:text-amber-600">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>{t("visits.paymentDue")}</AlertTitle>
                  <AlertDescription className="text-xs">{t("pos.payLaterScanned")}</AlertDescription>
                </Alert>
              )}




              {cart.length === 0 ? (
                <div className="py-8 text-center border-2 border-dashed rounded-lg">
                  <ShoppingCart className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="text-xs text-muted-foreground">{t("pos.cart")} —</p>
                </div>
              ) : (
                <ul className="divide-y rounded-lg border bg-muted/20">
                  {cart.map((l) => (
                    <li key={l.key} className="p-2.5 flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{l.name}</div>
                        <div className="text-xs text-muted-foreground">{l.unit_price} ؋ · {l.qty * l.unit_price} ؋</div>
                      </div>
                      {l.kind === "product" && (
                        <div className="flex items-center rounded-md border bg-background">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => bump(l.key, -1)}><Minus className="h-3 w-3" /></Button>
                          <span className="w-6 text-center text-sm font-medium">{l.qty}</span>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => bump(l.key, 1)}><Plus className="h-3 w-3" /></Button>
                        </div>
                      )}
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => remove(l.key)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="space-y-1">
                <Label>{t("pos.discount")} (؋)</Label>
                <Input type="number" value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} />
                <div className="flex gap-1 pt-1">
                  {[0, 5, 10, 15, 20].map((p) => (
                    <Button key={p} type="button" size="sm" variant={discount === Math.round((subtotal * p) / 100) && p > 0 ? "default" : "outline"}
                      className="flex-1 h-7 text-xs"
                      onClick={() => setDiscount(Math.round((subtotal * p) / 100))}>
                      {p === 0 ? t("common.clear") || "0" : `${p}%`}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label>{t("pos.payment")}</Label>
                <Select value={paymentMethod} onValueChange={(v: any) => setPaymentMethod(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">{t("pos.cash")}</SelectItem>
                    <SelectItem value="card">{t("pos.card")}</SelectItem>
                    <SelectItem value="other">{t("pos.otherPay")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="space-y-1.5 rounded-lg bg-gradient-to-br from-primary/[0.06] to-transparent p-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t("pos.subtotal")}</span>
                  <span className="font-medium">{subtotal} ؋</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-sm text-amber-600">
                    <span>−{t("pos.discount")}</span>
                    <span>−{discount} ؋</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-1 border-t">
                  <span className="text-sm font-medium">{t("memberships.totalDue")}</span>
                  <span className="text-2xl font-bold text-primary">{total} <span className="text-sm">؋</span></span>
                </div>
              </div>

              <Button className="w-full h-11 text-base shadow-md" disabled={!shift || cart.length === 0 || checkout.isPending} onClick={() => checkout.mutate()}>
                <Wallet className="h-4 w-4 me-2" />{t("pos.checkout")}
              </Button>

              {lastSaleId && (
                <div className="grid grid-cols-2 gap-2">
                  {(["thermal", "a4"] as const).map((fmt) => (
                    <Button key={fmt} variant="outline" onClick={() => printSaleReceipt(lastSaleId!, fmt)}>
                      <Printer className="h-4 w-4 me-2" />
                      {fmt === "thermal" ? (t("pos.printThermal") || "Thermal") : (t("pos.printA4") || "A4")}
                    </Button>
                  ))}
                </div>
              )}
              {!shift && <p className="text-xs text-amber-600 text-center">{t("pos.noShift")}</p>}
            </CardContent>
          </Card>

          {shift && (
            <Card>
              <CardHeader><CardTitle className="text-base">{t("pos.shiftSales")}</CardTitle></CardHeader>
              <CardContent>
                {shiftSales.length === 0 ? (
                  <p className="text-sm text-muted-foreground">—</p>
                ) : (
                  <ul className="divide-y">
                    {shiftSales.map((s: any) => (
                      <li key={s.id} className="py-2 flex items-center justify-between text-sm">
                        <div>
                          <div>{s.customers?.full_name ?? t("memberships.walkIn")}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(s.created_at).toLocaleTimeString()} · {t(`pos.${s.payment_method === "cash" ? "cash" : s.payment_method === "card" ? "card" : "otherPay"}`)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={s.status === "voided" ? "line-through text-muted-foreground" : "font-medium"}>
                            {s.total} ؋
                          </span>
                          {s.status === "voided" ? (
                            <Badge variant="secondary">{t("pos.voided")}</Badge>
                          ) : (
                            <Button size="sm" variant="ghost" onClick={() => voidSale.mutate(s.id)}>
                              {t("pos.void")}
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={openShiftDlg} onOpenChange={setOpenShiftDlg}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("pos.openShift")}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>{t("pos.openingFloat")} (؋)</Label>
            <Input type="number" value={floatAmt} onChange={(e) => setFloatAmt(Number(e.target.value) || 0)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenShiftDlg(false)}>{t("common.cancel")}</Button>
            <Button onClick={() => openShift.mutate()} disabled={openShift.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={closeShiftDlg} onOpenChange={setCloseShiftDlg}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("pos.closeShift")}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>{t("pos.closingAmount")} (؋)</Label>
            <Input type="number" value={closingAmt} onChange={(e) => setClosingAmt(Number(e.target.value) || 0)} />
            <p className="text-xs text-muted-foreground">{t("pos.closingHint")}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseShiftDlg(false)}>{t("common.cancel")}</Button>
            <Button onClick={() => closeShift.mutate()} disabled={closeShift.isPending}>{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
