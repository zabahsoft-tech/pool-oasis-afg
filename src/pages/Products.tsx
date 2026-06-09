import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Pencil, AlertTriangle } from "lucide-react";

const empty = {
  id: "",
  name: "",
  sku: "",
  category: "drink" as "drink" | "food" | "gear" | "service" | "other",
  price: 0,
  cost: "" as string | number,
  stock_qty: "" as string | number,
  low_stock_threshold: "" as string | number,
  active: true,
};

export default function Products() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload: any = {
        name: form.name,
        sku: form.sku || null,
        category: form.category,
        price: Number(form.price) || 0,
        cost: form.cost === "" ? null : Number(form.cost),
        stock_qty: form.stock_qty === "" ? null : Number(form.stock_qty),
        low_stock_threshold:
          form.low_stock_threshold === "" ? null : Number(form.low_stock_threshold),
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
      active: p.active,
    });
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("products.title")}</h1>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setForm(empty); }}>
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
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.sku")}</Label>
                <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.category")}</Label>
                <Select value={form.category} onValueChange={(v: any) => setForm({ ...form, category: v })}>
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
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">{t("common.loading")}</div>
          ) : products.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {products.map((p: any) => {
                const low = p.low_stock_threshold != null && p.stock_qty != null && p.stock_qty <= p.low_stock_threshold;
                return (
                  <li key={p.id} className="flex items-center justify-between p-4 gap-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate flex items-center gap-2">
                        {p.name}
                        {low && (
                          <span className="inline-flex items-center text-amber-600 text-xs gap-1">
                            <AlertTriangle className="h-3 w-3" /> {t("products.lowStock")}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t(`products.cat.${p.category}`)}
                        {p.sku && ` · ${p.sku}`}
                        {p.stock_qty != null && ` · ${t("products.stock")}: ${p.stock_qty}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold">{p.price} ؋</span>
                      <Badge variant={p.active ? "default" : "secondary"}>
                        {p.active ? t("packages.active") : t("packages.archived")}
                      </Badge>
                      <Button variant="ghost" size="sm" onClick={() => startEdit(p)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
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
