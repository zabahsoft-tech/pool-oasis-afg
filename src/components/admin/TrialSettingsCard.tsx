import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Save, Gift } from "lucide-react";
import { appDate } from "@/lib/dates/calendar";
import {
  DEFAULT_TRIAL, TRIAL_DAYS_MAX, TRIAL_DAYS_MIN, trialDaysValid, trialEndFor,
  type AfterTrial, type TrialSettings,
} from "@/lib/trialSettings";

type PlanOption = { id: string; code: string; name: string; archived_at: string | null };
const FULL = "all";

export function TrialSettingsCard({ plans }: { plans: PlanOption[] }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [form, setForm] = useState<TrialSettings>(DEFAULT_TRIAL);

  const { data, isLoading, isError } = useQuery<TrialSettings>({
    queryKey: ["trial-settings"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("get_trial_settings");
      if (error) throw error;
      return { ...DEFAULT_TRIAL, ...(data ?? {}) } as TrialSettings;
    },
  });
  useEffect(() => { if (data) setForm(data); }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("set_trial_settings", {
        _enabled: form.trial_enabled, _days: form.trial_days,
        _plan_id: form.trial_plan_id, _after: form.after_trial,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t("plans.trial.saved")); qc.invalidateQueries({ queryKey: ["trial-settings"] }); },
    onError: (e: any) => toast.error(t(`plans.trial.errors.${e?.message}`, { defaultValue: t("plans.trial.errors.generic") })),
  });

  const planLabel = (p: PlanOption) =>
    ["free", "pro", "enterprise"].includes(p.code) ? t(`superAdmin.planName.${p.code}`) : p.name;
  const daysOk = trialDaysValid(form.trial_days);
  const end = trialEndFor(form, new Date());
  const options = plans.filter((p) => !p.archived_at || p.id === form.trial_plan_id);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2"><Gift className="h-4 w-4 text-primary" />{t("plans.trial.title")}</span>
          <Badge variant={form.trial_enabled ? "default" : "secondary"}>
            {form.trial_enabled ? t("plans.trial.on") : t("plans.trial.off")}
          </Badge>
        </CardTitle>
        <p className="text-sm text-muted-foreground">{t("plans.trial.subtitle")}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? <Skeleton className="h-32 w-full" /> : isError ? (
          <p className="text-sm text-destructive">{t("plans.trial.errors.load")}</p>
        ) : (
          <>
            <label className="flex items-center justify-between gap-3 rounded-md border p-3">
              <span className="text-sm">
                <span className="font-medium block">{t("plans.trial.enabled")}</span>
                <span className="text-muted-foreground text-xs">{t("plans.trial.enabledHint")}</span>
              </span>
              <Switch checked={form.trial_enabled} onCheckedChange={(v) => setForm({ ...form, trial_enabled: v })} />
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs" htmlFor="trial-days">{t("plans.trial.days")}</Label>
                <Input id="trial-days" type="number" min={TRIAL_DAYS_MIN} max={TRIAL_DAYS_MAX} dir="ltr"
                  value={Number.isFinite(form.trial_days) ? form.trial_days : ""} aria-invalid={!daysOk}
                  onChange={(e) => setForm({ ...form, trial_days: e.target.value === "" ? NaN : Number(e.target.value) })} />
                {!daysOk && <p className="text-xs text-destructive">{t("plans.trial.errors.invalid_trial_days")}</p>}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("plans.trial.access")}</Label>
                <Select value={form.trial_plan_id ?? FULL}
                  onValueChange={(v) => setForm({ ...form, trial_plan_id: v === FULL ? null : v })}>
                  <SelectTrigger aria-label={t("plans.trial.access")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={FULL}>{t("plans.trial.fullAccess")}</SelectItem>
                    {options.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{t("plans.trial.planAccess", { plan: planLabel(p) })}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("plans.trial.after")}</Label>
                <Select value={form.after_trial} onValueChange={(v) => setForm({ ...form, after_trial: v as AfterTrial })}>
                  <SelectTrigger aria-label={t("plans.trial.after")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="locked">{t("plans.trial.afterLocked")}</SelectItem>
                    <SelectItem value="free">{t("plans.trial.afterFree")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              {end
                ? t("plans.trial.previewOn", { date: appDate(end) })
                : t("plans.trial.previewOff")}
              {" "}{t("plans.trial.runningHint")}
            </p>

            <Button onClick={() => save.mutate()} disabled={save.isPending || !daysOk}>
              <Save className="h-4 w-4 me-1" /> {t("common.save")}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
