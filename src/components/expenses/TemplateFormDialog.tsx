import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

const CATEGORIES = ["salary", "utilities", "supplies", "maintenance", "rent", "marketing", "other"] as const;
const METHODS = ["cash", "card", "bank", "other"] as const;
const RECURRENCE = ["none", "daily", "weekly", "monthly"] as const;

export function TemplateFormDialog({
  open, onOpenChange, template,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  template?: any;
}) {
  const { t } = useTranslation();
  const { tenant, user } = useAuth();
  const qc = useQueryClient();
  const isEdit = !!template;

  const [form, setForm] = useState<any>({
    name: "", category: "rent", default_amount: "", payment_method: "cash",
    vendor: "", note: "", recurrence: "none", recurrence_day: "",
    next_run_at: new Date().toISOString().slice(0, 10), active: true,
  });

  useEffect(() => {
    if (!open) return;
    if (template) {
      setForm({
        name: template.name,
        category: template.category,
        default_amount: String(template.default_amount ?? 0),
        payment_method: template.payment_method,
        vendor: template.vendor ?? "",
        note: template.note ?? "",
        recurrence: template.recurrence,
        recurrence_day: template.recurrence_day != null ? String(template.recurrence_day) : "",
        next_run_at: template.next_run_at ?? new Date().toISOString().slice(0, 10),
        active: template.active,
      });
    } else {
      setForm({
        name: "", category: "rent", default_amount: "", payment_method: "cash",
        vendor: "", note: "", recurrence: "none", recurrence_day: "",
        next_run_at: new Date().toISOString().slice(0, 10), active: true,
      });
    }
  }, [open, template]);

  const save = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      const payload: any = {
        name: form.name,
        category: form.category,
        default_amount: Number(form.default_amount) || 0,
        payment_method: form.payment_method,
        vendor: form.vendor || null,
        note: form.note || null,
        recurrence: form.recurrence,
        recurrence_day: form.recurrence_day ? Number(form.recurrence_day) : null,
        next_run_at: form.recurrence === "none" ? null : form.next_run_at,
        active: form.active,
      };
      if (isEdit) {
        const { error } = await (supabase as any).from("expense_templates").update(payload).eq("id", template.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from("expense_templates").insert({
          ...payload, tenant_id: tenant.id, created_by: user?.id,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      onOpenChange(false);
      qc.invalidateQueries({ queryKey: ["expense-templates"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("expenses.template.edit") : t("expenses.template.new")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 max-h-[70vh] overflow-y-auto pe-1">
          <div className="space-y-1">
            <Label>{t("expenses.template.name")}</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("expenses.template.namePh")} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>{t("expenses.category")}</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{t(`expenses.cat.${c}`)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("expenses.template.default")}</Label>
              <Input type="number" value={form.default_amount} onChange={(e) => setForm({ ...form, default_amount: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>{t("expenses.method")}</Label>
              <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {METHODS.map((m) => <SelectItem key={m} value={m}>{t(`expenses.method_${m}`)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("expenses.vendor")}</Label>
              <Input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>{t("expenses.note")}</Label>
            <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 gap-3 border-t pt-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>{t("expenses.template.recurrence")}</Label>
              <Select value={form.recurrence} onValueChange={(v) => setForm({ ...form, recurrence: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RECURRENCE.map((r) => <SelectItem key={r} value={r}>{t(`expenses.template.${r}`)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {form.recurrence !== "none" && (
              <div className="space-y-1">
                <Label>{t("expenses.template.nextRun")}</Label>
                <Input type="date" value={form.next_run_at} onChange={(e) => setForm({ ...form, next_run_at: e.target.value })} />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Label>{t("expenses.template.active")}</Label>
            <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !form.name}>{t("common.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
