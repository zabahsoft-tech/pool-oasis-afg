import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ListSkeleton } from "@/components/skeletons/Skeletons";
import { toast } from "sonner";
import {
  Plus, Pencil, AlertTriangle, MoreHorizontal, PackagePlus,
  SlidersHorizontal, ClipboardCheck, History, Boxes, Package, TrendingDown,
} from "lucide-react";
import { ReceiveStockDialog } from "@/components/products/ReceiveStockDialog";
import { AdjustStockDialog } from "@/components/products/AdjustStockDialog";
import { CountStockDialog } from "@/components/products/CountStockDialog";
import { StockHistoryDialog } from "@/components/products/StockHistoryDialog";
import { MovementsTab } from "@/components/products/MovementsTab";
import { SuppliersTab } from "@/components/products/SuppliersTab";

const empty = {
  id: "",
  name: "",
  sku: "",
  category: "drink" as "drink" | "food" | "gear" | "service" | "other",
  price: 0,
  cost: "" as string | number,
  stock_qty: "" as string | number,
  low_stock_threshold: "" as string | number,
  reorder_point: "" as string | number,
  reorder_qty: "" as string | number,
  active: true,
};

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="rounded-md bg-muted p-2"><Icon className="h-4 w-4" /></div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-lg font-semibold truncate">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Products() {
  const { t, i18n } = useTranslation();
  const dir = i18n.dir();
  const [searchParams, setSearchParams] = useSearchParams();
  const qc = useQueryClient();
  const { canManageAccounting } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [filter, setFilter] = useState<"all" | "low">("all");

  const [receiveFor, setReceiveFor] = useState<any | null>(null);
  const [adjustFor, setAdjustFor] = useState<any | null>(null);
  const [countFor, setCountFor] = useState<any | null>(null);
  const [historyFor, setHistoryFor] = useState<any | null>(null);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("rental_only", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const stats = useMemo(() => {
    let total = 0, low = 0, value = 0;
    for (const p of products as any[]) {
      total += 1;
      const thr = p.reorder_point ?? p.low_stock_threshold;
      if (p.stock_qty != null && thr != null && p.stock_qty <= thr) low += 1;
      if (p.stock_qty != null) {
        const c = Number(p.avg_cost ?? p.cost ?? 0);
        value += Number(p.stock_qty) * c;
      }
    }
    return { total, low, value };
  }, [products]);

  const visible = useMemo(() => {
    if (filter === "all") return products as any[];
    return (products as any[]).filter((p) => {
      const thr = p.reorder_point ?? p.low_stock_threshold;
      return p.stock_qty != null && thr != null && p.stock_qty <= thr;
    });
  }, [products, filter]);

  const save = useMutation({
    mutationFn: async () => {
      if (!canManageAccounting) throw new Error(t("staffPage.paymentDenied"));
      const payload: any = {
        name: form.name,
        sku: form.sku || null,
        category: form.category,
        price: Number(form.price) || 0,
        cost: form.cost === "" ? null : Number(form.cost),
        stock_qty: form.stock_qty === "" ? null : Number(form.stock_qty),
        low_stock_threshold:
          form.low_stock_threshold === "" ? null : Number(form.low_stock_threshold),
        reorder_point: form.reorder_point === "" ? null : Number(form.reorder_point),
        reorder_qty: form.reorder_qty === "" ? null : Number(form.reorder_qty),
        active: form.active,
      };
      if (form.id) {
        const { error } = await supabase.from("products").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
        if (!tenantId) throw new Error("No tenant");
        payload.tenant_id = tenantId;
        const { error } = await supabase.from("products").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      setOpen(false);
      setForm(empty);
      qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const startEdit = (p: any) => {
    setForm({
      id: p.id,
      name: p.name,
      sku: p.sku ?? "",
      category: p.category,
      price: p.price,
      cost: p.cost ?? "",
      stock_qty: p.stock_qty ?? "",
      low_stock_threshold: p.low_stock_threshold ?? "",
      reorder_point: p.reorder_point ?? "",
      reorder_qty: p.reorder_qty ?? "",
      active: p.active,
    });
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("products.title")}</h1>
        {canManageAccounting && <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setForm(empty); }}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 me-2" />{t("products.new")}</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{form.id ? t("common.edit") : t("products.new")}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1 md:col-span-2">
                <Label>{t("common.name")}</Label>
                <Input dir="auto" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.sku")}</Label>
                <Input dir="ltr" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.category")}</Label>
                <Select dir={dir} value={form.category} onValueChange={(v: any) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="drink">{t("products.cat.drink")}</SelectItem>
                    <SelectItem value="food">{t("products.cat.food")}</SelectItem>
                    <SelectItem value="gear">{t("products.cat.gear")}</SelectItem>
                    <SelectItem value="service">{t("products.cat.service")}</SelectItem>
                    <SelectItem value="other">{t("products.cat.other")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t("products.price")} (؋)</Label>
                <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.cost")} (؋)</Label>
                <Input type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.stock")}</Label>
                <Input type="number" value={form.stock_qty} onChange={(e) => setForm({ ...form, stock_qty: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.lowThreshold")}</Label>
                <Input type="number" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.reorderPoint")}</Label>
                <Input type="number" value={form.reorder_point} onChange={(e) => setForm({ ...form, reorder_point: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.reorderQty")}</Label>
                <Input type="number" value={form.reorder_qty} onChange={(e) => setForm({ ...form, reorder_qty: e.target.value })} />
              </div>
              <div className="flex items-center justify-between md:col-span-2 rounded-lg border px-3 py-2">
                <Label>{t("packages.active")}</Label>
                <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={() => save.mutate()} disabled={!form.name || save.isPending}>
                {t("common.save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Stat icon={Package} label={t("products.title")} value={stats.total} />
        <Stat icon={TrendingDown} label={t("products.needsReorder")} value={stats.low} />
        <Stat icon={Boxes} label={t("products.stockValue")} value={`${Math.round(stats.value)} ؋`} />
      </div>

      <Tabs dir={dir} value={searchParams.get("tab") ?? "products"} onValueChange={tab => setSearchParams({ tab })}>
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="products">{t("products.tabs.products")}</TabsTrigger>
          <TabsTrigger value="movements">{t("products.tabs.movements")}</TabsTrigger>
          {canManageAccounting && <TabsTrigger value="suppliers">{t("products.tabs.suppliers")}</TabsTrigger>}
        </TabsList>

        <TabsContent value="products" className="space-y-3">
          <div className="flex gap-2">
            <Button variant={filter === "all" ? "default" : "outline"} size="sm" onClick={() => setFilter("all")}>
              {t("products.tabs.products")} ({stats.total})
            </Button>
            <Button variant={filter === "low" ? "default" : "outline"} size="sm" onClick={() => setFilter("low")}>
              {t("products.needsReorder")} ({stats.low})
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <ListSkeleton rows={6} />
              ) : visible.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">—</div>
              ) : (
                <ul className="divide-y">
                  {visible.map((p: any) => {
                    const thr = p.reorder_point ?? p.low_stock_threshold;
                    const low = thr != null && p.stock_qty != null && p.stock_qty <= thr;
                    return (
                      <li key={p.id} className="flex flex-wrap items-center justify-between p-4 gap-3 text-start">
                        <div className="min-w-0 flex-1 basis-48">
                          <div className="font-medium flex flex-wrap items-center gap-2">
                            <bdi className="min-w-0 break-words">{p.name}</bdi>
                            {low && (
                              <span className="inline-flex items-center text-amber-600 text-xs gap-1">
                                <AlertTriangle className="h-3 w-3" /> {t("products.lowStock")}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t(`products.cat.${p.category}`)}
                            {p.sku && <> · <bdi dir="ltr">{p.sku}</bdi></>}
                            {p.stock_qty != null && <> · {t("products.stock")}: <bdi dir="ltr">{p.stock_qty}</bdi></>}
                            {p.avg_cost != null && <> · {t("products.avgCost")}: <bdi dir="ltr">{Number(p.avg_cost).toFixed(2)} ؋</bdi></>}
                          </div>
                        </div>
                        <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
                          <bdi dir="ltr" className="font-semibold whitespace-nowrap tabular-nums">{p.price} ؋</bdi>
                          <Badge variant={p.active ? "default" : "secondary"}>
                            {p.active ? t("packages.active") : t("packages.archived")}
                          </Badge>
                          {canManageAccounting && <Button variant="ghost" size="sm" onClick={() => startEdit(p)}>
                            <Pencil className="h-4 w-4" />
                          </Button>}
                          <DropdownMenu dir={dir}>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem disabled={!canManageAccounting} onClick={() => setReceiveFor(p)}>
                                <PackagePlus className="h-4 w-4 me-2" /> {t("products.actions.receive")}
                              </DropdownMenuItem>
                              <DropdownMenuItem disabled={!canManageAccounting} onClick={() => setAdjustFor(p)}>
                                <SlidersHorizontal className="h-4 w-4 me-2" /> {t("products.actions.adjust")}
                              </DropdownMenuItem>
                              <DropdownMenuItem disabled={!canManageAccounting} onClick={() => setCountFor(p)}>
                                <ClipboardCheck className="h-4 w-4 me-2" /> {t("products.actions.count")}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setHistoryFor(p)}>
                                <History className="h-4 w-4 me-2" /> {t("products.actions.history")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements"><MovementsTab /></TabsContent>
        {canManageAccounting && <TabsContent value="suppliers"><SuppliersTab /></TabsContent>}
      </Tabs>

      <ReceiveStockDialog product={receiveFor} open={!!receiveFor} onOpenChange={(o) => !o && setReceiveFor(null)} />
      <AdjustStockDialog product={adjustFor} open={!!adjustFor} onOpenChange={(o) => !o && setAdjustFor(null)} />
      <CountStockDialog product={countFor} open={!!countFor} onOpenChange={(o) => !o && setCountFor(null)} />
      <StockHistoryDialog product={historyFor} open={!!historyFor} onOpenChange={(o) => !o && setHistoryFor(null)} />
    </div>
  );
}
