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
import { isPaidCatalogPlan } from "@/lib/planCatalog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  const [showRemoved, setShowRemoved] = useState(false);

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
    onError: () => toast.error(t("plans.saveFailed")),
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

      <p className="text-sm text-muted-foreground">{t("plans.catalogHint")}</p>
      <Button variant="outline" size="sm" onClick={() => setShowRemoved(!showRemoved)}>
        {showRemoved ? t("plans.showActive") : t("plans.showRemoved")}
      </Button>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {plans.filter(isPaidCatalogPlan).filter((p) => showRemoved ? !!p.archived_at : !p.archived_at).map((p) => (
          <Card key={p.id} className={p.archived_at ? "opacity-70" : ""}>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>{p.name}</span>
                {p.archived_at && <Badge variant="secondary">{t("plans.removed")}</Badge>}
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
              <Button variant="outline" size="sm" onClick={() => setEditing(p)} aria-label={t("plans.editNamed", { name: p.name })}>
                {t("common.edit")}
              </Button>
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
  const [confirmRemove, setConfirmRemove] = useState(false);
  useEffect(() => { setForm(plan); }, [plan?.id]);

  const refreshPlans = () => {
    for (const key of ["admin-plans", "tenant-available-plans", "admin-tenant-plan-options", "tenant-billing", "plan-features", "trial-settings"]) {
      qc.invalidateQueries({ queryKey: [key] });
    }
  };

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
    onSuccess: () => { toast.success(t("common.saved")); refreshPlans(); onClose(); },
    onError: () => toast.error(t("plans.saveFailed")),
  });
  const archive = useMutation({
    mutationFn: async () => {
      if (!form) return;
      const { error } = await supabase.from("plans")
        .update({ archived_at: form.archived_at ? null : new Date().toISOString() })
        .eq("id", form.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t("common.saved")); refreshPlans(); onClose(); },
    onError: () => toast.error(t("plans.saveFailed")),
  });

  return (
    <Sheet open={!!plan} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        {form && (
          <>
            <SheetHeader>
              <SheetTitle>{form.name}</SheetTitle>
              <div className="text-xs text-muted-foreground"><bdi dir="ltr">{form.code}</bdi></div>
            </SheetHeader>
            <div className="space-y-3 mt-4">
              <Field label={t("common.name")}>
                <Input aria-label={t("common.name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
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
                <Button variant="outline" disabled={archive.isPending || save.isPending}
                  onClick={() => form.archived_at ? archive.mutate() : setConfirmRemove(true)}>
                  <Archive className="h-4 w-4 me-1" />
                  {form.archived_at ? t("plans.unarchive") : t("plans.remove")}
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("plans.removeTitle", { name: plan?.name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("plans.removeDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={archive.isPending} onClick={(event) => { event.preventDefault(); archive.mutate(); }}>
              {t("plans.remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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
