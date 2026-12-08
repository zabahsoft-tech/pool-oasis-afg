import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone } from "@/lib/phone";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Pencil, ShoppingCart, HandCoins, History } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PurchaseDialog, PayDialog, HistoryDialog, type SupplierRow } from "@/components/products/SupplierPurchaseDialogs";
import { toast } from "sonner";

const empty = {
  id: "", name: "", contact_name: "", phone: "", email: "",
  address: "", notes: "", active: true,
};

export function SuppliersTab() {
  const { t, i18n } = useTranslation();
  const tf = (k: string) => t(`supplierFlow.${k}`);
  const qc = useQueryClient();
  const [buy, setBuy] = useState<SupplierRow | null>(null);
  const [pay, setPay] = useState<SupplierRow | null>(null);
  const [hist, setHist] = useState<SupplierRow | null>(null);
  const balances = useQuery({ queryKey: ["supplier-balances"], queryFn: async () => {
    const { data, error } = await (supabase.rpc as any)("supplier_balances"); if (error) throw error;
    return (data ?? []) as { supplier_id: string; qty: number; purchases: number; total: number; paid: number; due: number }[];
  } });
  const bal = (id: string) => balances.data?.find(b => b.supplier_id === id) ?? { qty: 0, purchases: 0, total: 0, paid: 0, due: 0 };
  const sum = (k: "qty" | "total" | "paid" | "due") => (balances.data ?? []).reduce((a, b) => a + Number(b[k]), 0);
  const money = (n: number) => <bdi>{Number(n ?? 0).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const { data = [], isLoading } = useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("suppliers")
        .select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload: any = {
        name: form.name,
        contact_name: form.contact_name || null,
        phone: normalizePhone(form.phone ?? "") || null,
        email: form.email || null,
        address: form.address || null,
        notes: form.notes || null,
        active: form.active,
      };
      if (form.id) {
        const { error } = await supabase.from("suppliers").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
        if (!tenantId) throw new Error("No tenant");
        payload.tenant_id = tenantId;
        const { error } = await supabase.from("suppliers").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      setOpen(false); setForm(empty);
      qc.invalidateQueries({ queryKey: ["suppliers"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const edit = (s: any) => { setForm({ ...empty, ...s }); setOpen(true); };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setForm(empty); }}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 me-2" />{t("products.suppliers.new")}</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{form.id ? t("common.edit") : t("products.suppliers.new")}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1 md:col-span-2">
                <Label>{t("common.name")}</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.suppliers.contact")}</Label>
                <Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>{t("products.suppliers.phone")}</Label>
                <PhoneInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label>{t("products.suppliers.email")}</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label>{t("products.suppliers.address")}</Label>
                <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label>{t("products.suppliers.notes")}</Label>
                <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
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
            <div className="p-4"><Skeleton className="h-24" /></div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">{t("products.suppliers.empty")}</div>
          ) : (
            <Table>
              <TableHeader><TableRow>
                <TableHead>{t("common.name")}</TableHead><TableHead>{tf("purchases")}</TableHead><TableHead>{tf("qty")}</TableHead>
                <TableHead>{tf("total")}</TableHead><TableHead>{tf("paid")}</TableHead><TableHead>{tf("due")}</TableHead><TableHead>{tf("actions")}</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {data.map((s: any) => { const b = bal(s.id); const row = { id: s.id, name: s.name, due: Number(b.due) }; return (
                  <TableRow key={s.id}>
                    <TableCell><div className="font-medium">{s.name} {!s.active && <Badge variant="secondary" className="ms-1">{t("packages.archived")}</Badge>}</div><div className="text-xs text-muted-foreground">{[s.contact_name, s.phone].filter(Boolean).join(" · ")}</div></TableCell>
                    <TableCell><bdi>{b.purchases}</bdi></TableCell><TableCell><bdi>{Number(b.qty).toLocaleString(i18n.language)}</bdi></TableCell>
                    <TableCell>{money(b.total)}</TableCell><TableCell>{money(b.paid)}</TableCell>
                    <TableCell>{Number(b.due) > 0 ? <span className="font-semibold text-destructive">{money(b.due)}</span> : <Badge variant="outline">{tf("settled")}</Badge>}</TableCell>
                    <TableCell><div className="flex flex-wrap gap-1">
                      <Button size="sm" onClick={() => setBuy(row)}><ShoppingCart className="h-4 w-4" />{tf("newPurchase")}</Button>
                      <Button size="sm" variant="outline" disabled={!(Number(b.due) > 0)} onClick={() => setPay(row)}><HandCoins className="h-4 w-4" />{tf("pay")}</Button>
                      <Button size="sm" variant="ghost" onClick={() => setHist(row)}><History className="h-4 w-4" />{tf("history")}</Button>
                      <Button variant="ghost" size="sm" aria-label={t("common.edit")} onClick={() => edit(s)}><Pencil className="h-4 w-4" /></Button>
                    </div></TableCell>
                  </TableRow>); })}
                <TableRow className="font-semibold"><TableCell>{tf("totalsRow")}</TableCell><TableCell /><TableCell><bdi>{sum("qty").toLocaleString(i18n.language)}</bdi></TableCell><TableCell>{money(sum("total"))}</TableCell><TableCell>{money(sum("paid"))}</TableCell><TableCell className="text-destructive">{money(sum("due"))}</TableCell><TableCell /></TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <PurchaseDialog supplier={buy} onClose={() => setBuy(null)} />
      <PayDialog supplier={pay} onClose={() => setPay(null)} />
      <HistoryDialog supplier={hist} onClose={() => setHist(null)} />
    </div>
  );
}
