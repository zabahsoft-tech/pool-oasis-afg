import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Download } from "lucide-react";
import { toCsv, downloadCsv } from "@/lib/csv";
import { ExpenseList } from "@/components/expenses/ExpenseList";
import { ExpenseFormDialog } from "@/components/expenses/ExpenseFormDialog";
import { TemplatesTab } from "@/components/expenses/TemplatesTab";
import { ScheduledTab } from "@/components/expenses/ScheduledTab";

const CATEGORIES = ["salary", "utilities", "supplies", "maintenance", "rent", "marketing", "other"] as const;

export default function Expenses() {
  const { t } = useTranslation();
  const { tenant, canManageAccounting } = useAuth();
  const canWrite = canManageAccounting;

  const now = new Date();
  const [ym, setYm] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [filterCat, setFilterCat] = useState<string>("all");
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const monthRange = useMemo(() => {
    const [y, m] = ym.split("-").map(Number);
    const start = new Date(Date.UTC(y, m - 1, 1)).toISOString();
    const end = new Date(Date.UTC(y, m, 1)).toISOString();
    return { start, end };
  }, [ym]);

  const { data: rows = [] } = useQuery({
    queryKey: ["expenses", tenant?.id, filterCat, ym],
    queryFn: async () => {
      let q = (supabase as any).from("expenses").select("*")
        .gte("paid_at", monthRange.start).lt("paid_at", monthRange.end)
        .order("paid_at", { ascending: false });
      if (filterCat !== "all") q = q.eq("category", filterCat);
      const { data } = await q;
      return data ?? [];
    },
    enabled: !!tenant,
  });

  const total = rows.reduce((s: number, r: any) => s + r.amount, 0);
  const topCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of rows) map[r.category] = (map[r.category] ?? 0) + r.amount;
    const best = Object.entries(map).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
  }, [rows]);

  const exportCsv = () => {
    const csv = toCsv(rows, [
      { key: "paid_at", label: "Date" },
      { key: "category", label: "Category" },
      { key: "amount", label: "Amount" },
      { key: "payment_method", label: "Method" },
      { key: "vendor", label: "Vendor" },
      { key: "note", label: "Note" },
    ]);
    downloadCsv(`expenses-${ym}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("expenses.title")}</h1>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs">{t("expenses.filter.month")}</Label>
            <Input type="month" value={ym} onChange={(e) => setYm(e.target.value)} className="w-40" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">{t("expenses.filter.category")}</Label>
            <Select value={filterCat} onValueChange={setFilterCat}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{t(`expenses.cat.${c}`)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" onClick={exportCsv}><Download className="h-4 w-4 me-2" />{t("common.export")}</Button>
          {canWrite && (
            <Button onClick={() => { setEditing(null); setOpen(true); }}>
              <Plus className="h-4 w-4 me-2" />{t("expenses.new")}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card><CardContent className="p-4">
          <bdi dir="ltr" className="block text-2xl font-bold text-rose-600">{total.toLocaleString()} ؋</bdi>
          <div className="text-xs text-muted-foreground mt-1">{t("expenses.total")}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <bdi dir="ltr" className="block text-2xl font-bold">{rows.length}</bdi>
          <div className="text-xs text-muted-foreground mt-1">{t("expenses.count")}</div>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="truncate text-2xl font-bold" title={topCategory ? t(`expenses.cat.${topCategory}`) : undefined}>{topCategory ? t(`expenses.cat.${topCategory}`) : "—"}</div>
          <div className="text-xs text-muted-foreground mt-1">{t("expenses.topCategory")}</div>
        </CardContent></Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid h-auto w-full grid-cols-3 sm:inline-flex sm:w-auto">
          <TabsTrigger value="all">{t("expenses.tabs.all")}</TabsTrigger>
          <TabsTrigger value="templates">{t("expenses.tabs.templates")}</TabsTrigger>
          <TabsTrigger value="scheduled">{t("expenses.tabs.scheduled")}</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <ExpenseList rows={rows} onEdit={(e) => { setEditing(e); setOpen(true); }} />
        </TabsContent>
        <TabsContent value="templates" className="mt-4"><TemplatesTab /></TabsContent>
        <TabsContent value="scheduled" className="mt-4"><ScheduledTab /></TabsContent>
      </Tabs>

      <ExpenseFormDialog open={open} onOpenChange={setOpen} expense={editing} />
    </div>
  );
}
