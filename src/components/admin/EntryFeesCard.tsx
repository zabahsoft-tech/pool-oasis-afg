import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

const CATEGORIES = ["male", "female", "kid", "senior"] as const;
const DOW = [
  { v: 0, k: "sun" }, { v: 1, k: "mon" }, { v: 2, k: "tue" },
  { v: 3, k: "wed" }, { v: 4, k: "thu" }, { v: 5, k: "fri" }, { v: 6, k: "sat" },
];

export function EntryFeesCard({ tenantId }: { tenantId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [fees, setFees] = useState<Record<string, number>>({
    male: 0, female: 0, kid: 0, senior: 0,
  });

  const { data: fetchedFees } = useQuery({
    queryKey: ["entry_fees", tenantId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("entry_fees")
        .select("category, price, active")
        .eq("tenant_id", tenantId);
      if (error) throw error;
      return (data ?? []) as { category: string; price: number; active: boolean }[];
    },
  });

  useEffect(() => {
    if (!fetchedFees) return;
    const next: Record<string, number> = { male: 0, female: 0, kid: 0, senior: 0 };
    fetchedFees.forEach((f) => { next[f.category] = f.price; });
    setFees(next);
  }, [fetchedFees]);

  const saveFees = useMutation({
    mutationFn: async () => {
      const rows = CATEGORIES.map((c) => ({
        tenant_id: tenantId, category: c, price: Number(fees[c]) || 0, active: true,
      }));
      const { error } = await (supabase as any)
        .from("entry_fees")
        .upsert(rows, { onConflict: "tenant_id,category" });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["entry_fees"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const { data: discounts = [] } = useQuery({
    queryKey: ["entry_fee_discounts", tenantId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("entry_fee_discounts")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [newDisc, setNewDisc] = useState({
    name: "", percent_off: 10, days_of_week: [] as number[],
    start_time: "08:00", end_time: "12:00", categories: [] as string[], active: true,
  });

  const addDisc = useMutation({
    mutationFn: async () => {
      if (!newDisc.name.trim()) throw new Error("name required");
      const { error } = await (supabase as any).from("entry_fee_discounts").insert({
        tenant_id: tenantId, ...newDisc,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.saved"));
      setNewDisc({
        name: "", percent_off: 10, days_of_week: [],
        start_time: "08:00", end_time: "12:00", categories: [], active: true,
      });
      qc.invalidateQueries({ queryKey: ["entry_fee_discounts"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleDisc = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await (supabase as any)
        .from("entry_fee_discounts").update({ active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["entry_fee_discounts"] }),
  });

  const delDisc = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("entry_fee_discounts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["entry_fee_discounts"] }),
  });

  const toggleDow = (v: number) => {
    setNewDisc((d) => ({
      ...d,
      days_of_week: d.days_of_week.includes(v)
        ? d.days_of_week.filter((x) => x !== v)
        : [...d.days_of_week, v].sort(),
    }));
  };
  const toggleCat = (c: string) => {
    setNewDisc((d) => ({
      ...d,
      categories: d.categories.includes(c)
        ? d.categories.filter((x) => x !== c)
        : [...d.categories, c],
    }));
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("entryFees.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("entryFees.hint")}</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {CATEGORIES.map((c) => (
              <div key={c} className="space-y-1">
                <Label>{t(`entryFees.cat_${c}`)}</Label>
                <Input
                  type="number" min={0}
                  value={fees[c]}
                  onChange={(e) => setFees({ ...fees, [c]: Number(e.target.value) })}
                />
              </div>
            ))}
          </div>
          <Button onClick={() => saveFees.mutate()} disabled={saveFees.isPending}>
            {t("common.save")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("entryFees.discounts")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3 rounded-lg border p-3 bg-muted/30">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>{t("entryFees.name")}</Label>
                <Input value={newDisc.name}
                  onChange={(e) => setNewDisc({ ...newDisc, name: e.target.value })}
                  placeholder={t("entryFees.namePh")} />
              </div>
              <div className="space-y-1">
                <Label>{t("entryFees.percent")}</Label>
                <Input type="number" min={1} max={100} value={newDisc.percent_off}
                  onChange={(e) => setNewDisc({ ...newDisc, percent_off: Number(e.target.value) })} />
              </div>
              <div className="space-y-1">
                <Label>{t("entryFees.window")}</Label>
                <div className="flex items-center gap-2">
                  <Input type="time" value={newDisc.start_time}
                    onChange={(e) => setNewDisc({ ...newDisc, start_time: e.target.value })} />
                  <span className="text-muted-foreground">—</span>
                  <Input type="time" value={newDisc.end_time}
                    onChange={(e) => setNewDisc({ ...newDisc, end_time: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t("entryFees.days")}</Label>
              <div className="flex flex-wrap gap-2">
                {DOW.map((d) => {
                  const on = newDisc.days_of_week.includes(d.v);
                  return (
                    <button key={d.v} type="button" onClick={() => toggleDow(d.v)}
                      className={`px-3 py-1 text-xs rounded-full border ${on ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}>
                      {t(`entryFees.dow_${d.k}`)}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">{t("entryFees.daysHint")}</p>
            </div>
            <div className="space-y-1">
              <Label>{t("entryFees.appliesTo")}</Label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => {
                  const on = newDisc.categories.includes(c);
                  return (
                    <button key={c} type="button" onClick={() => toggleCat(c)}
                      className={`px-3 py-1 text-xs rounded-full border ${on ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}>
                      {t(`entryFees.cat_${c}`)}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">{t("entryFees.catsHint")}</p>
            </div>
            <Button onClick={() => addDisc.mutate()} disabled={addDisc.isPending || !newDisc.name.trim()}>
              <Plus className="h-4 w-4 me-2" />{t("entryFees.addDiscount")}
            </Button>
          </div>

          {discounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {discounts.map((d: any) => (
                <li key={d.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="min-w-0">
                    <div className="font-medium">{d.name} · {d.percent_off}%</div>
                    <div className="text-xs text-muted-foreground">
                      {d.start_time?.slice(0, 5)}–{d.end_time?.slice(0, 5)}
                      {" · "}
                      {(d.days_of_week?.length ? d.days_of_week : [0,1,2,3,4,5,6])
                        .map((v: number) => t(`entryFees.dow_${DOW[v].k}`)).join(", ")}
                      {d.categories?.length ? " · " + d.categories.map((c: string) => t(`entryFees.cat_${c}`)).join(", ") : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Switch checked={d.active} onCheckedChange={(v) => toggleDisc.mutate({ id: d.id, active: v })} />
                    <Button size="icon" variant="ghost" onClick={() => delDisc.mutate(d.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
