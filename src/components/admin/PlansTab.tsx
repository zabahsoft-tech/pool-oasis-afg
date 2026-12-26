import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";
import { Plus, Save, Archive } from "lucide-react";
import { TrialSettingsCard } from "./TrialSettingsCard";

const FEATURE_KEYS = [
  "pos", "lockers", "sessions", "keys_management",
  "insights", "attendance_forecast", "cohort_retention",
  "customer_portal", "announcements", "notifications",
  "accounting", "multi_staff", "audit_export",
];

type Plan = {
  id: string; code: string; name: string;
  customer_cap: number | null; staff_cap: number | null;
  monthly_fee: number; annual_free_months: number; features: Record<string, boolean>;
  is_default: boolean; archived_at: string | null;
};

export function PlansTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Plan | null>(null);
  const planName = (code: string) => t(`superAdmin.planName.${code}`, code);

  const { data: plans = [] } = useQuery<Plan[]>({
    queryKey: ["admin-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plans").select("*").order("monthly_fee", { ascending: true });
      if (error) throw error;
      return (data as any) ?? [];
    },
  });

  const newPlan = useMutation({
    mutationFn: async () => {
      const code = "custom-" + Math.random().toString(36).slice(2, 6);
      const { data, error } = await supabase.from("plans").insert({
        code, name: t("plans.customPlan"), customer_cap: 200, staff_cap: 5,
        monthly_fee: 2500, annual_free_months: 2, features: Object.fromEntries(FEATURE_KEYS.map(k => [k, true])),
      }).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: (p: any) => { qc.invalidateQueries({ queryKey: ["admin-plans"] }); setEditing(p as Plan); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t("plans.title")}</h2>
        <Button size="sm" onClick={() => newPlan.mutate()}>
          <Plus className="h-4 w-4 me-1" /> {t("plans.new")}
        </Button>
      </div>

      <TrialSettingsCard plans={plans} />

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {plans.map((p) => (
          <Card key={p.id} className={p.archived_at ? "opacity-50" : "cursor-pointer hover:bg-accent/30"}
            onClick={() => setEditing(p)}>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>{["free", "pro", "enterprise"].includes(p.code) ? planName(p.code) : p.name}</span>
                {p.is_default && <Badge variant="secondary">{t("plans.default")}</Badge>}
              </CardTitle>
              <div className="text-xs text-muted-foreground"><bdi dir="ltr">{p.code}</bdi></div>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <div><bdi dir="ltr">{p.monthly_fee.toLocaleString()}</bdi> <span className="text-muted-foreground">{t("plans.perMonth")}</span></div>
              <div className="text-xs text-muted-foreground">{t("plans.annualFreeMonths")}: <bdi dir="ltr">{p.annual_free_months}</bdi></div>
              <div className="text-muted-foreground text-xs">
                {t("plans.customers")}: {p.customer_cap ?? "∞"} · {t("plans.staff")}: {p.staff_cap ?? "∞"}
              </div>
              <div className="text-xs text-muted-foreground">
                {Object.values(p.features ?? {}).filter(Boolean).length} / {FEATURE_KEYS.length} {t("plans.featuresOn")}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {editing && <PlanDrawer plan={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PlanDrawer({ plan, onClose }: { plan: Plan | null; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [form, setForm] = useState<Plan | null>(null);
  useEffect(() => { setForm(plan); }, [plan?.id]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form) return;
      const { error } = await supabase.from("plans").update({
        name: form.name,
        customer_cap: form.customer_cap,
        staff_cap: form.staff_cap,
        monthly_fee: form.monthly_fee,
        annual_free_months: form.annual_free_months,
        features: form.features,
      }).eq("id", form.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["admin-plans"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const archive = useMutation({
    mutationFn: async () => {
      if (!form) return;
      const { error } = await supabase.from("plans")
        .update({ archived_at: form.archived_at ? null : new Date().toISOString() })
        .eq("id", form.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t("common.saved")); qc.invalidateQueries({ queryKey: ["admin-plans"] }); onClose(); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Sheet open={!!plan} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        {form && (
          <>
            <SheetHeader>
              <SheetTitle>{["free", "pro", "enterprise"].includes(form.code) ? t(`superAdmin.planName.${form.code}`) : form.name}</SheetTitle>
              <div className="text-xs text-muted-foreground"><bdi dir="ltr">{form.code}</bdi></div>
            </SheetHeader>
            <div className="space-y-3 mt-4">
              <Field label={t("common.name")}>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("superAdmin.customerCap")}>
                  <Input type="number" value={form.customer_cap ?? ""} placeholder="∞"
                    onChange={(e) => setForm({ ...form, customer_cap: e.target.value === "" ? null : Number(e.target.value) })} />
                </Field>
                <Field label={t("superAdmin.staffCap")}>
                  <Input type="number" value={form.staff_cap ?? ""} placeholder="∞"
                    onChange={(e) => setForm({ ...form, staff_cap: e.target.value === "" ? null : Number(e.target.value) })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("superAdmin.monthlyFee")}>
                  <Input type="number" min="0" value={form.monthly_fee}
                    onChange={(e) => setForm({ ...form, monthly_fee: Number(e.target.value) })} />
                </Field>
                <Field label={t("plans.annualFreeMonths")}>
                  <Input type="number" min="0" max="11" value={form.annual_free_months}
                    onChange={(e) => setForm({ ...form, annual_free_months: Math.max(0, Math.min(11, Number(e.target.value))) })} />
                </Field>
              </div>
              <p className="text-xs text-muted-foreground">{t("plans.annualDiscountHint")}</p>

              <div>
                <Label className="text-xs">{t("plans.features")}</Label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {FEATURE_KEYS.map((k) => (
                    <label key={k} className="flex items-center gap-2 text-sm text-start">
                      <Checkbox
                        checked={form.features?.[k] !== false}
                        onCheckedChange={(v) => setForm({
                          ...form,
                          features: { ...(form.features ?? {}), [k]: !!v },
                        })}
                      />
                      {t(`features.${k}` as any, { defaultValue: k })}
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button onClick={() => save.mutate()} disabled={save.isPending}>
                  <Save className="h-4 w-4 me-1" /> {t("common.save")}
                </Button>
                {!form.is_default && (
                  <Button variant="outline" onClick={() => archive.mutate()}>
                    <Archive className="h-4 w-4 me-1" />
                    {form.archived_at ? t("plans.unarchive") : t("plans.archive")}
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}
