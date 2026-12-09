import { appDate } from '@/lib/dates/calendar';
import { useActivePackages } from "@/hooks/useActivePackages";
import { membershipPurchaseError } from "@/lib/customers/membershipRules";
import { useEffect, useMemo, useState } from "react";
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
import { Plus, Minus, Trash2, ShoppingCart, Wallet, Lock, Unlock, Printer, KeyRound, Search, AlertTriangle, Package as PackageIcon, Boxes, Receipt, Loader2, ListPlus, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { printSaleReceipt } from "@/lib/receipt";
import { ShiftSalesCard } from "@/components/pos/ShiftSalesCard";
import { CloseShiftReview } from "@/components/pos/CloseShiftReview";
import { posCustomerRuleError } from "@/lib/pos/customerCheckout";
import { isSavedTabLine, newSaleSubtotal, newVisitTabItems, posCartTotals, posDiscountError, savedTabTotal, visitTabRuleError, type VisitCartLine } from "@/lib/pos/visitTab";
import { CustomerSearch } from "@/components/pos/CustomerSearch";
import type { PosCustomerAudience } from "@/lib/pos/customerAudience";
import { Link } from "react-router-dom";
import { cartStockIssues, productQuantityInCart, remainingProductStock, stockIssueForProduct } from "@/lib/pos/stock";

import { RentalsPanel } from "@/components/pos/RentalsPanel";

type CartLine = VisitCartLine;
type PoolVisit = {
  id: string;
  customer_id: string;
  payment_due: boolean;
  membership_id?: string | null;
  customers?: { id: string; full_name: string; member_code?: string; phone?: string | null } | null;
  pool_keys?: { key_code: string } | null;
};

export default function POS() {
  const { t } = useTranslation();
  const { user, tenant } = useAuth();
  const qc = useQueryClient();
  const [lastSaleId, setLastSaleId] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [salesMode, setSalesMode] = useState<PosCustomerAudience>("pool");
  const [customerId, setCustomerId] = useState<string>("");
  const activeMemberships = useActivePackages(customerId || null);
  const ownedPackages = activeMemberships.data;
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "other">("cash");
  const [discount, setDiscount] = useState(0);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [openShiftDlg, setOpenShiftDlg] = useState(false);
  const [closeShiftDlg, setCloseShiftDlg] = useState(false);
  const [floatAmt, setFloatAmt] = useState(0);
  const [keyCode, setKeyCode] = useState("");
  const [keyHint, setKeyHint] = useState<{ code: string; source: "open" } | null>(null);
  const [openVisit, setOpenVisit] = useState<{ id: string; payment_due: boolean } | null>(null);
  const [tabChargeIds, setTabChargeIds] = useState<string[]>([]);
  const [keyLoading, setKeyLoading] = useState(false);
  const [keyMatches, setKeyMatches] = useState<PoolVisit[]>([]);

  const { data: shift } = useQuery({
    queryKey: ["my-shift", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("cashbox_sessions")
        .select("*")
        .eq("operator_id", user?.id ?? "")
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

  useEffect(() => {
    if (!tenant?.id) return;
    const channel = supabase
      .channel(`pos-products-${tenant.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "products", filter: `tenant_id=eq.${tenant.id}` },
        (payload) => {
          const updated = payload.new as any;
          qc.setQueriesData<any[]>({ queryKey: ["pos-products"] }, (current) => {
            if (!current) return current;
            if (!updated.active) return current.filter((product) => product.id !== updated.id);
            return current.map((product) => product.id === updated.id ? {
              ...product,
              name: updated.name,
              price: updated.price,
              stock_qty: updated.stock_qty,
              category: updated.category,
            } : product);
          });
        },
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [tenant?.id, qc]);

  useEffect(() => {
    if (!tenant?.id) return;
    const channel = supabase
      .channel(`pos-visits-${tenant.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "visits", filter: `tenant_id=eq.${tenant.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["pos-open-customer-ids", tenant.id] });
          qc.invalidateQueries({ queryKey: ["pos-customer-search", tenant.id] });
          qc.invalidateQueries({ queryKey: ["open-visits"] });
          qc.invalidateQueries({ queryKey: ["pending-pay-later"] });
        },
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [tenant?.id, qc]);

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
        .select("id, total, payment_method, status, created_at, customers(full_name), sale_items(kind, memberships(entries_used))")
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

  const cartTotals = useMemo(() => posCartTotals(cart, discount || 0), [cart, discount]);
  const { subtotal, total } = cartTotals;
  const discountError = posDiscountError(cart, discount || 0);
  const hasMembershipLine = cart.some((l) => l.kind === "membership");
  const newTabItems = useMemo(() => newVisitTabItems(cart), [cart]);
  const newTabTotal = useMemo(() => newSaleSubtotal(cart), [cart]);
  const existingTabTotal = useMemo(() => savedTabTotal(cart), [cart]);
  const currentStockIssues = useMemo(() => cartStockIssues(cart, products), [cart, products]);
  const stockErrorText = (issue: { name: string; available: number; requested: number }) =>
    t("feedback.pos.stockExceeded", issue);

  const addProduct = (p: any) => {
    const issue = stockIssueForProduct(p, cart, 1);
    if (issue) {
      toast.error(stockErrorText(issue));
      return;
    }
    setCart((c) => {
      const k = `product:${p.id}`;
      const existing = c.find((l) => l.key === k);
      if (existing) return c.map((l) => (l.key === k ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { key: k, kind: "product", refId: p.id, name: p.name, qty: 1, unit_price: p.price }];
    });
  };
  const addPackage = (p: any) => {
    if (membershipPurchaseError(ownedPackages?.size ?? 0, cart.filter(l => l.kind === "membership").length)) { toast.error(t("memberships.oneActiveOnly")); return; }
    setCart((c) => {
      if (c.some((l) => l.kind === "membership" && l.refId === p.id)) return c;
      const k = `membership:${p.id}:${Date.now()}`;
      return [...c, { key: k, kind: "membership", refId: p.id, name: `${p.name} (${t("memberships.title").toLowerCase()})`, qty: 1, unit_price: p.price }];
    });
  };
  const bump = (k: string, delta: number) => {
    const line = cart.find((item) => item.key === k);
    if (line?.kind === "product" && delta > 0) {
      const product = products.find((item: any) => item.id === line.refId);
      const issue = product ? stockIssueForProduct(product, cart, delta) : null;
      if (issue) {
        toast.error(stockErrorText(issue));
        return;
      }
    }
    setCart((c) => c.map((l) => (l.key === k ? { ...l, qty: Math.max(1, l.qty + delta) } : l)));
  };
  const remove = (k: string) => setCart((c) => c.filter((l) => l.key !== k));

  const resetPoolContext = () => {
    setCustomerId("");
    setKeyCode("");
    setKeyHint(null);
    setOpenVisit(null);
    setTabChargeIds([]);
    setKeyMatches([]);
    setPaymentMethod("cash");
    setDiscount(0);
    setCart((current) => current.filter((line) => line.kind === "product" && !isSavedTabLine(line)));
  };

  const changeSalesMode = (nextMode: PosCustomerAudience) => {
    if (nextMode === salesMode) return;
    setSalesMode(nextMode);
    resetPoolContext();
  };

  const loadVisit = async (visit: PoolVisit, keyCode?: string, preserveNewProducts = true) => {
    const { data: charges, error: chargesError } = await supabase
      .from("visit_charges" as any)
      .select("id, kind, product_id, package_id, name, qty, unit_price")
      .eq("visit_id", visit.id)
      .is("settled_sale_id", null)
      .order("created_at");
    if (chargesError) throw chargesError;

    const tabLines: CartLine[] = ((charges ?? []) as any[]).map((charge) => ({
      key: `tab:${charge.id}`,
      kind: charge.kind === "package" ? "membership" : "product",
      refId: charge.product_id ?? charge.package_id ?? null,
      name: charge.name,
      qty: charge.qty,
      unit_price: charge.unit_price,
    }));

    let entryLine: CartLine | null = null;
    if (visit.payment_due) {
      const { data: fee, error: feeError } = await (supabase.rpc as any)("compute_entry_fee", { _customer_id: visit.customer_id });
      if (feeError) throw feeError;
      const amount = (fee as any)?.final ?? 0;
      if (amount > 0) {
        const category = (fee as any)?.category;
        const discountName = (fee as any)?.discount_name;
        entryLine = {
          key: `entry:${visit.id}`,
          kind: "entry",
          refId: null,
          name: `${t("pos.entryLine")} — ${t(`entryFees.cat_${category}`)}${discountName ? ` · ${discountName}` : ""}`,
          qty: 1,
          unit_price: amount,
        };
      }
    }

    setCustomerId(visit.customer_id);
    setKeyHint({ code: keyCode || visit.pool_keys?.key_code || "", source: "open" });
    setOpenVisit({ id: visit.id, payment_due: !!visit.payment_due });
    setTabChargeIds(((charges ?? []) as any[]).map((charge) => charge.id));
    setKeyMatches([]);
    setCart((current) => [
      ...tabLines,
      ...(entryLine ? [entryLine] : []),
      ...(preserveNewProducts ? current.filter((line) => line.kind === "product" && !isSavedTabLine(line)) : []),
    ]);
    if (visit.payment_due) toast.warning(t("pos.payLaterScanned"), { duration: 6000 });
  };

  const lookupKey = async (raw: string) => {
    const code = raw.trim();
    if (!code || keyLoading) return;
    setKeyLoading(true);
    try {
      const { data: tenantId, error: tenantError } = await (supabase.rpc as any)("current_tenant_id");
      if (tenantError) throw tenantError;
      if (!tenantId) throw new Error("customer_not_found");
      const { data: key, error: keyError } = await supabase
        .from("pool_keys")
        .select("id, key_code")
        .eq("tenant_id", tenantId)
        .ilike("key_code", code)
        .maybeSingle();
      if (keyError) throw keyError;
      if (!key) {
        resetPoolContext();
        toast.error(t("pos.keyNotFound"));
        return;
      }

      const { data: visits, error: visitsError } = await supabase
        .from("visits")
        .select("id, customer_id, membership_id, payment_due, customers(id, full_name, member_code, phone), pool_keys(key_code)")
        .eq("key_id", key.id)
        .is("exit_time", null)
        .order("entry_time", { ascending: false });
      if (visitsError) throw visitsError;
      const matches = (visits ?? []) as unknown as PoolVisit[];
      if (!matches.length) {
        resetPoolContext();
        toast.error(t("pos.keyNoOpenVisit"));
        return;
      }
      setKeyCode("");
      if (matches.length > 1) {
        resetPoolContext();
        setKeyMatches(matches);
        return;
      }
      await loadVisit(matches[0], key.key_code);
    } catch (error: any) {
      toast.error(t(`pos.errors.${error?.message}`, { defaultValue: error?.message || t("pos.keyNotFound") }));
    } finally {
      setKeyLoading(false);
    }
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

  const selectCustomer = async (value: string) => {
    const nextId = value === "walkin" ? "" : value;
    if (nextId === customerId) return;
    resetPoolContext();
    setCustomerId(nextId);
    if (!nextId) return;
    try {
      const { data: visit, error } = await supabase
        .from("visits")
        .select("id, customer_id, membership_id, payment_due, customers(id, full_name, member_code, phone), pool_keys(key_code)")
        .eq("customer_id", nextId)
        .is("exit_time", null)
        .order("entry_time", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (salesMode === "pool" && !visit) {
        toast.error(t("pos.customerNotInPool"));
        return;
      }
      if (salesMode === "general" && visit) {
        toast.error(t("pos.customerInPool"));
        return;
      }
      if (visit) await loadVisit(visit as unknown as PoolVisit, (visit as any).pool_keys?.key_code);
    } catch (error: any) {
      toast.error(error?.message || t("pos.keyNotFound"));
    }
  };

  const checkout = useMutation({
    mutationFn: async () => {
      if (!shift) throw new Error(t("pos.noShift"));
      if (cart.length === 0) throw new Error(t("pos.emptyCart"));
      if (currentStockIssues.length > 0) throw new Error(stockErrorText(currentStockIssues[0]));
      if (discountError) throw new Error(t(`pos.${discountError}`));
      let hasOpenVisit = !!openVisit;
      if (customerId) {
        const { data: freshVisit, error: visitError } = await supabase
          .from("visits")
          .select("id")
          .eq("customer_id", customerId)
          .is("exit_time", null)
          .order("entry_time", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (visitError) throw visitError;
        hasOpenVisit = !!freshVisit;
        if (salesMode === "pool" && freshVisit && openVisit && freshVisit.id !== openVisit.id) {
          throw new Error(t("pos.customerVisitChanged"));
        }
      }
      const customerError = posCustomerRuleError({ customerId, paymentMethod, hasMembershipLine, salesMode, hasOpenVisit });
      if (customerError) throw new Error(t(`pos.${customerError}`));
      if (hasMembershipLine) {
        const fresh = await activeMemberships.refetch();
        if (fresh.error) throw fresh.error;
        if (membershipPurchaseError(fresh.data?.size ?? 0, Math.max(0, cart.filter(l => l.kind === "membership").length - 1))) throw new Error("membership_already_active");
      }

      const items = cart.map((line) => ({
        kind: line.kind,
        product_id: line.kind === "product" ? line.refId : null,
        package_id: line.kind === "membership" ? line.refId : null,
        qty: line.qty,
        unit_price: line.unit_price,
      }));
      const { data, error } = await (supabase.rpc as any)("create_pos_sale", {
        _customer_id: customerId || null,
        _payment_method: paymentMethod,
        _discount: discount || 0,
        _items: items,
        _tab_charge_ids: tabChargeIds,
        _entry_visit_id: openVisit?.payment_due && cart.some((line) => line.kind === "entry") ? openVisit.id : null,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async (saleId) => {
      toast.success(t("pos.saleComplete"));
      setLastSaleId(saleId);
      setCart([]);
      setDiscount(0);
      setCustomerId("");
      setPaymentMethod("cash");
      setKeyCode("");
      setKeyHint(null);
      setOpenVisit(null);
      setTabChargeIds([]);
      try { await printSaleReceipt(saleId); } catch {}
      qc.invalidateQueries({ queryKey: ["shift-sales"] });
      qc.invalidateQueries({ queryKey: ["pos-products"] });
      qc.invalidateQueries({ queryKey: ["open-visits"] });
      qc.invalidateQueries({ queryKey: ["pending-pay-later"] });
      qc.invalidateQueries({ queryKey: ["memberships"] });
      qc.invalidateQueries({ queryKey: ["customer-active-packages"] });
      qc.invalidateQueries({ queryKey: ["my-purchases"] });
      qc.invalidateQueries({ queryKey: ["reports"] });
      qc.invalidateQueries({ queryKey: ["pnl"] });
    },
    onError: (e: any) => toast.error(t(`pos.errors.${e?.message}`, { defaultValue: e?.message })),
  });

  const addToExitBill = useMutation({
    mutationFn: async () => {
      if (discount !== 0) throw new Error(t("pos.discountPayNowOnly"));
      if (!openVisit) throw new Error(t("pos.tabNeedsOpenVisit"));
      const ruleError = visitTabRuleError({ customerId, visitId: openVisit?.id ?? null, itemCount: newTabItems.length });
      if (ruleError) throw new Error(t(`pos.${ruleError}`));
      if (currentStockIssues.length > 0) throw new Error(stockErrorText(currentStockIssues[0]));
      const { data, error } = await (supabase.rpc as any)("add_pos_visit_charges", {
        _visit_id: openVisit.id,
        _items: newTabItems,
      });
      if (error) throw error;
      return {
        result: data,
        visit: {
          id: openVisit.id,
          customer_id: customerId,
          payment_due: openVisit.payment_due,
          pool_keys: keyHint?.code ? { key_code: keyHint.code } : null,
        } as PoolVisit,
      };
    },
    onSuccess: async ({ result, visit }) => {
      toast.success(t("pos.addedToExitBill", { total: (result as any)?.addedTotal ?? newTabTotal }));
      setDiscount(0);
      await loadVisit(visit, keyHint?.code, false);
      for (const key of ["open-tab-charges", "pending-pay-later", "open-visits", "payments"]) {
        qc.invalidateQueries({ queryKey: [key] });
      }
    },
    onError: (error: any) => toast.error(t(`pos.errors.${error?.message}`, { defaultValue: error?.message })),
  });

  const handleSaleChanged = (replacementSaleId: string | null) => {
    if (replacementSaleId) setLastSaleId(replacementSaleId);
    for (const key of ["shift-sales", "pos-products", "memberships", "customer-active-packages", "my-purchases", "my-memberships", "reports", "pnl", "dashboard"]) {
      qc.invalidateQueries({ queryKey: [key] });
    }
  };

  const filteredProducts = products.filter((p: any) =>
    !productSearch ? true : p.name.toLowerCase().includes(productSearch.toLowerCase())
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
        <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant="outline"><Link to="/app/shifts">{t("shifts.title")}</Link></Button>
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


      <div className="rounded-xl border bg-card p-3 shadow-sm">
        <Label className="mb-2 block text-xs font-medium text-muted-foreground">{t("pos.salesCustomerGroups")}</Label>
        <Tabs value={salesMode} onValueChange={(value) => changeSalesMode(value as PosCustomerAudience)}>
          <TabsList className="grid h-11 w-full grid-cols-2 sm:max-w-xl" aria-label={t("pos.salesCustomerGroups")}>
            <TabsTrigger value="pool" className="gap-2">
              <KeyRound className="h-4 w-4" />{t("pos.poolCustomers")}
            </TabsTrigger>
            <TabsTrigger value="general" className="gap-2">
              <Users className="h-4 w-4" />{t("pos.generalCustomers")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="mt-2 text-xs text-muted-foreground">{t(salesMode === "pool" ? "pos.poolModeHint" : "pos.generalModeHint")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-4">
          <div className={`grid grid-cols-1 gap-2 ${salesMode === "pool" ? "sm:grid-cols-2" : ""}`}>
            {salesMode === "pool" && <div className="space-y-1.5">
              <Label htmlFor="pos-pool-key" className="flex items-center gap-1.5 text-xs font-medium"><KeyRound className="h-3.5 w-3.5 text-primary" />{t("pos.poolCustomerKey")}</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                  <Input
                    id="pos-pool-key"
                    aria-label={t("pos.poolCustomerKey")}
                    className="ps-9 h-11 border-primary/30 focus-visible:ring-primary/40 bg-primary/[0.03]"
                    placeholder={t("pos.searchKey")}
                    value={keyCode}
                    onChange={(e) => setKeyCode(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void lookupKey(keyCode); } }}
                    autoFocus
                    dir="ltr"
                  />
                </div>
                <Button type="button" size="icon" className="h-11 w-11 shrink-0" aria-label={t("pos.validateKey")} title={t("pos.validateKey")} disabled={!keyCode.trim() || keyLoading} onClick={() => void lookupKey(keyCode)}>
                  {keyLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t("pos.poolCustomerKeyHint")}</p>
            </div>}
            <div className={`space-y-1.5 self-start ${salesMode === "pool" ? "sm:pt-6" : ""}`}>
              <Label htmlFor="pos-product-search" className="sr-only">{t("common.search")}</Label>
              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="pos-product-search" className="ps-9 h-11" placeholder={t("common.search")} value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
              </div>
            </div>
          </div>


          <Tabs defaultValue="products" className="space-y-3">
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="products" className="gap-2">
                <Boxes className="h-4 w-4" />{t("products.title")}
                <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{filteredProducts.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="packages" className="gap-2">
                <PackageIcon className="h-4 w-4" />{t("packages.title")}
                <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{packages.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="rentals">{t("rentals.title")}</TabsTrigger>
            </TabsList>

            <TabsContent value="rentals"><RentalsPanel search={productSearch} visitId={salesMode === "pool" ? openVisit?.id ?? null : null} onIssued={async () => {
              if (!openVisit) return;
              await loadVisit({ id: openVisit.id, customer_id: customerId, payment_due: openVisit.payment_due }, keyHint?.code);
            }} /></TabsContent>

            <TabsContent value="products" className="mt-0">
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {filteredProducts.length === 0 ? (
                  <p className="text-sm text-muted-foreground col-span-full text-center py-8">—</p>
                ) : filteredProducts.map((p: any) => {
                  const requested = productQuantityInCart(cart, p.id);
                  const available = remainingProductStock(p, cart);
                  const low = available != null && available <= 5;
                  const out = available != null && available <= 0;
                  return (
                    <button key={p.id} type="button" onClick={() => addProduct(p)}
                      className="group relative text-start rounded-xl border bg-card p-3 hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 transition-all aria-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:hover:translate-y-0 aria-disabled:hover:shadow-none"
                      aria-disabled={out}>
                      <div className="text-sm font-medium truncate">{p.name}</div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="shrink-0 text-sm font-semibold text-primary"><bdi>{p.price} ؋</bdi></span>
                        {available != null && (
                          <Badge variant={out ? "destructive" : low ? "outline" : "secondary"} className={`h-5 shrink-0 whitespace-nowrap px-1.5 text-[10px] ${low && !out ? "border-amber-500/60 text-amber-700 dark:text-amber-300" : ""}`}>
                            <bdi>{out ? `${t("feedback.pos.outOfStock")} · ${available}` : t("feedback.pos.stockAvailable", { count: available })}</bdi>
                          </Badge>
                        )}
                      </div>
                      {requested > 0 && <div className="mt-1.5 text-[10px] text-muted-foreground"><bdi>{t("feedback.pos.inCart", { count: requested })}</bdi></div>}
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
                  const isOwned = (ownedPackages?.size ?? 0) > 0;
                  const until = ownedPackages?.values().next().value;
                  return (
                  <button key={p.id} type="button" disabled={isOwned || !customerId || activeMemberships.isFetching || activeMemberships.isError || hasMembershipLine} title={isOwned || hasMembershipLine ? t("memberships.oneActiveOnly") : !customerId ? t("pos.membershipNeedsCustomer") : undefined} onClick={() => addPackage(p)}
                    className="group text-start rounded-xl border bg-gradient-to-br from-primary/5 to-transparent p-3 hover:border-primary/50 hover:shadow-md hover:-translate-y-0.5 transition-all disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:shadow-none">
                    <div className="flex items-center gap-2 mb-1">
                      <PackageIcon className="h-3.5 w-3.5 text-primary" />
                      <div className="text-sm font-medium truncate">{p.name}</div>
                    </div>
                    <div className="text-sm font-semibold text-primary mt-1">{p.price} ؋</div>
                    {isOwned && (
                      <Badge variant="secondary" className="mt-1.5 text-[10px]">
                        {t("memberships.oneActiveOnly")}{until ? ` · ${t("memberships.until")} ${appDate(new Date(until))}` : ""}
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
                <CustomerSearch
                  customerId={customerId}
                  selectedCustomer={selectedCustomer as any}
                  audience={salesMode}
                  allowWalkIn={salesMode === "general"}
                  onSelect={(value) => void selectCustomer(value)}
                />
                <p className="text-xs text-muted-foreground">{t(customerId
                  ? salesMode === "pool" ? "pos.poolCustomerHint" : "pos.generalCustomerHint"
                  : salesMode === "general" ? "pos.walkInCashHint" : "pos.poolModeHint")}</p>
                {keyHint && (
                  <div className="flex items-center gap-2 text-xs flex-wrap">
                    <Badge variant="secondary" className="gap-1"><KeyRound className="h-3 w-3" /><bdi>{keyHint.code}</bdi></Badge>
                    <span className="text-muted-foreground">{t("pos.keyOpenVisit")}</span>
                  </div>
                )}
                {openVisit && (
                  <div className="rounded-lg border border-primary/20 bg-primary/[0.04] p-2.5 text-xs flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">{t("pos.exitBillReady")}</span>
                    <span className="font-semibold text-primary"><bdi>{existingTabTotal} ؋</bdi></span>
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




              {currentStockIssues.length > 0 && (
                <Alert variant="destructive" role="alert">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>{t("feedback.pos.stockWarningTitle")}</AlertTitle>
                  <AlertDescription className="space-y-1 text-xs">
                    {currentStockIssues.map((issue) => <p key={issue.productId}>{stockErrorText(issue)}</p>)}
                  </AlertDescription>
                </Alert>
              )}

              {cart.length === 0 ? (
                <div className="py-8 text-center border-2 border-dashed rounded-lg">
                  <ShoppingCart className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="text-xs text-muted-foreground">{t("pos.cart")} —</p>
                </div>
              ) : (
                <ul className="divide-y rounded-lg border bg-muted/20">
                  {cart.map((l) => {
                    const savedLine = isSavedTabLine(l);
                    const lockedLine = savedLine || l.kind === "entry";
                    return (
                      <li key={l.key} className="p-2.5 flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{l.name}</div>
                          <div className="text-xs text-muted-foreground"><bdi>{l.unit_price} ؋ · {l.qty * l.unit_price} ؋</bdi></div>
                          {savedLine && <Badge variant="secondary" className="mt-1 text-[10px]">{t("pos.onExitBill")}</Badge>}
                        </div>
                        {l.kind === "product" && !savedLine && (
                          <div className="flex items-center rounded-md border bg-background">
                            <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`${t("common.remove")} ${l.name}`} onClick={() => bump(l.key, -1)}><Minus className="h-3 w-3" /></Button>
                            <span className="w-6 text-center text-sm font-medium">{l.qty}</span>
                            <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`${t("common.add", { defaultValue: "Add" })} ${l.name}`} onClick={() => bump(l.key, 1)}><Plus className="h-3 w-3" /></Button>
                          </div>
                        )}
                        {savedLine && <span className="text-sm font-medium shrink-0">×{l.qty}</span>}
                        {!lockedLine && (
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" aria-label={`${t("common.remove")} ${l.name}`} onClick={() => remove(l.key)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="space-y-2">
                <Label htmlFor="pos-discount">{t("pos.discount")} (؋)</Label>
                <Input
                  id="pos-discount"
                  type="number"
                  min={0}
                  step={1}
                  max={cartTotals.newItems}
                  value={discount}
                  disabled={cartTotals.newItems === 0}
                  aria-invalid={!!discountError}
                  aria-describedby="pos-discount-hint"
                  onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                />
                <p id="pos-discount-hint" className="text-xs text-muted-foreground">{t("pos.discountNewItemsOnly")}</p>
                {discountError && <p role="alert" className="text-xs text-destructive">{t(`pos.${discountError}`)}</p>}
                <div className="flex gap-1 pt-1">
                  {[0, 5, 10, 15, 20].map((p) => (
                    <Button key={p} type="button" size="sm" variant={discount === Math.round((cartTotals.newItems * p) / 100) && (p === 0 || cartTotals.newItems > 0) ? "default" : "outline"}
                      className="flex-1 h-7 text-xs"
                      disabled={p > 0 && cartTotals.newItems === 0}
                      onClick={() => setDiscount(Math.round((cartTotals.newItems * p) / 100))}>
                      {p === 0 ? t("common.clear") || "0" : `${p}%`}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label>{t("pos.payment")}</Label>
                <Select value={customerId ? paymentMethod : "cash"} onValueChange={(v: any) => setPaymentMethod(v)} disabled={salesMode === "general" && !customerId}>
                  <SelectTrigger aria-label={t("pos.payment")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">{t("pos.cash")}</SelectItem>
                    {customerId && <><SelectItem value="card">{t("pos.card")}</SelectItem><SelectItem value="other">{t("pos.otherPay")}</SelectItem></>}
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="space-y-1.5 rounded-lg bg-gradient-to-br from-primary/[0.06] to-transparent p-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t("pos.newItemsSubtotal")}</span>
                  <bdi className="font-medium">{cartTotals.newItems} ؋</bdi>
                </div>
                {cartTotals.previousAccount > 0 && <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t("pos.previousAccountTotal")}</span>
                  <bdi className="font-medium">{cartTotals.previousAccount} ؋</bdi>
                </div>}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t("pos.subtotal")}</span>
                  <bdi className="font-medium">{subtotal} ؋</bdi>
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

              {salesMode === "pool" && customerId && (
                <Button type="button" variant="outline" className="w-full h-11 border-primary/30" disabled={!openVisit || newTabItems.length === 0 || currentStockIssues.length > 0 || addToExitBill.isPending || checkout.isPending} onClick={() => addToExitBill.mutate()}>
                  {addToExitBill.isPending ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : <ListPlus className="h-4 w-4 me-2" />}
                  {t("pos.addToExitBill")}{newTabTotal > 0 ? ` · ${newTabTotal} ؋` : ""}
                </Button>
              )}

              <Button className="w-full h-11 text-base shadow-md" disabled={!shift || cart.length === 0 || (salesMode === "pool" && !customerId) || currentStockIssues.length > 0 || !!discountError || checkout.isPending || addToExitBill.isPending} onClick={() => checkout.mutate()}>
                {checkout.isPending ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : <Wallet className="h-4 w-4 me-2" />}{t("pos.payNow")}
              </Button>

              {lastSaleId && (
                <div className="grid grid-cols-2 gap-2">
                  {(["thermal", "a4"] as const).map((fmt) => (
                    <Button key={fmt} variant="outline" onClick={() => { if (lastSaleId) printSaleReceipt(lastSaleId, fmt); }}>
                      <Printer className="h-4 w-4 me-2" />
                      {fmt === "thermal" ? (t("pos.printThermal") || "Thermal") : (t("pos.printA4") || "A4")}
                    </Button>
                  ))}
                </div>
              )}
              {!shift && <p className="text-xs text-amber-600 text-center">{t("pos.noShift")}</p>}
            </CardContent>
          </Card>

          {shift && <ShiftSalesCard sales={shiftSales} onChanged={handleSaleChanged} />}
        </div>
      </div>

      <Dialog open={keyMatches.length > 0} onOpenChange={(open) => { if (!open) setKeyMatches([]); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t("pos.sharedKeyChooseCustomer")}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{t("pos.sharedKeyChooseHint")}</p>
          <div className="space-y-2">
            {keyMatches.map((visit) => (
              <Button key={visit.id} type="button" variant="outline" className="w-full h-auto justify-start py-3" onClick={() => void loadVisit(visit, visit.pool_keys?.key_code).catch((error) => toast.error(error?.message || t("pos.keyNotFound")))}>
                <KeyRound className="h-4 w-4 me-2 text-primary" />
                <span className="min-w-0 flex-1 text-start">
                  <span className="block font-medium">{visit.customers?.full_name ?? "—"}</span>
                  <span className="block text-xs text-muted-foreground"><bdi>{visit.customers?.member_code ?? "—"}</bdi>{visit.customers?.phone ? <> · <bdi dir="ltr">{visit.customers.phone}</bdi></> : null}</span>
                </span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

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

      {closeShiftDlg && shift && <CloseShiftReview id={shift.id} onClose={() => setCloseShiftDlg(false)} />}
    </div>
  );
}
