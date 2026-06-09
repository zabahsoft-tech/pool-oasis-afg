import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Download } from "lucide-react";
import { toast } from "sonner";
import { toCsv, downloadCsv } from "@/lib/csv";

const CATEGORIES = ["salary", "utilities", "supplies", "maintenance", "rent", "marketing", "other"] as const;
const METHODS = ["cash", "card", "bank", "other"] as const;

export default function Expenses() {
  const { t } = useTranslation();
  const { tenant, roles, user } = useAuth();
  const qc = useQueryClient();
  const canWrite = roles.includes("tenant_admin") || roles.includes("shopkeeper");
  const canDelete = roles.includes("tenant_admin");

  const [filterCat, setFilterCat] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    category: "supplies",
    amount: "",
    payment_method: "cash",
    paid_at: new Date().toISOString().slice(0, 10),
    vendor: "",
    note: "",
  });

  const { data: rows = [] } = useQuery({
    queryKey: ["expenses", tenant?.id, filterCat],
    queryFn: async () => {
      let q = (supabase as any).from("expenses").select("*").order("paid_at", { ascending: false });
      if (filterCat !== "all") q = q.eq("category", filterCat);
      const { data } = await q;
      return data ?? [];
    },
    enabled: !!tenant,
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      const { error } = await (supabase as any).from("expenses").insert({
        tenant_id: tenant.id,
        category: form.category,
        amount: Number(form.amount) || 0,
        payment_method: form.payment_method,
        paid_at: new Date(form.paid_at).toISOString(),
        vendor: form.vendor || null,
        note: form.note || null,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      setOpen(false);
      setForm({ ...form, amount: "", vendor: "", note: "" });
      qc.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("expenses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expenses"] }),
    onError: (e: any) => toast.error(e.message),
  });

  const total = rows.reduce((s: number, r: any) => s + r.amount, 0);

  const exportCsv = () => {
    const csv = toCsv(rows, [
      { key: "paid_at", label: "Date" },
      { key: "category", label: "Category" },
      { key: "amount", label: "Amount" },
      { key: "payment_method", label: "Method" },
      { key: "vendor", label: "Vendor" },
      { key: "note", label: "Note" },
    ]);
    downloadCsv(`expenses-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("expenses.title")}</h1>
        <div className="flex items-center gap-2">
          <Select value={filterCat} onValueChange={setFilterCat}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>{t(`expenses.cat.${c}`)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4 me-2" />{t("common.export")}
          </Button>
          {canWrite && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 me-2" />{t("expenses.new")}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t("expenses.new")}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{t("expenses.category")}</Label>
                      <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CATEGORIES.map((c) => (
                            <SelectItem key={c} value={c}>{t(`expenses.cat.${c}`)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("expenses.amount")}</Label>
                      <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t("expenses.method")}</Label>
                      <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {METHODS.map((m) => (
                            <SelectItem key={m} value={m}>{t(`expenses.method_${m}`)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("expenses.paidAt")}</Label>
                      <Input type="date" value={form.paid_at} onChange={(e) => setForm({ ...form, paid_at: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>{t("expenses.vendor")}</Label>
                    <Input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label>{t("expenses.note")}</Label>
                    <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                  <Button onClick={() => create.mutate()} disabled={create.isPending || !form.amount}>
                    {t("common.save")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between">
            <span>{t("expenses.total")}</span>
            <span>{total} ؋</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!rows.length ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {rows.map((r: any) => (
                <li key={r.id} className="py-2 flex items-center justify-between text-sm gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{t(`expenses.cat.${r.category}`)}</Badge>
                      <span className="font-medium">{r.amount} ؋</span>
                      <span className="text-xs text-muted-foreground">· {t(`expenses.method_${r.payment_method}`)}</span>
                    </div>
                    {(r.vendor || r.note) && (
                      <div className="text-xs text-muted-foreground truncate">
                        {r.vendor}{r.vendor && r.note ? " — " : ""}{r.note}
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(r.paid_at).toLocaleDateString()}
                  </div>
                  {canDelete && (
                    <Button variant="ghost" size="icon" onClick={() => del.mutate(r.id)}>
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
