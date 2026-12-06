import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { AttachmentUploader, type Attachment } from "./AttachmentUploader";

const CATEGORIES = ["salary", "utilities", "supplies", "maintenance", "rent", "marketing", "other"] as const;
const METHODS = ["cash", "card", "bank", "other"] as const;

export function ExpenseFormDialog({
  open, onOpenChange, expense,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  expense?: any;
}) {
  const { t } = useTranslation();
  const { tenant, user } = useAuth();
  const qc = useQueryClient();
  const isEdit = !!expense;

  const [tmpKey] = useState(() => `tmp/${crypto.randomUUID()}`);
  const [templateId, setTemplateId] = useState<string>("none");
  const [form, setForm] = useState({
    category: "supplies",
    amount: "",
    payment_method: "cash",
    paid_at: new Date().toISOString().slice(0, 10),
    vendor: "",
    note: "",
  });
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  useEffect(() => {
    if (!open) return;
    if (expense) {
      setForm({
        category: expense.category,
        amount: String(expense.amount),
        payment_method: expense.payment_method,
        paid_at: new Date(expense.paid_at).toISOString().slice(0, 10),
        vendor: expense.vendor ?? "",
        note: expense.note ?? "",
      });
      setAttachments(expense.attachments ?? []);
      setTemplateId(expense.template_id ?? "none");
    } else {
      setForm({
        category: "supplies", amount: "", payment_method: "cash",
        paid_at: new Date().toISOString().slice(0, 10), vendor: "", note: "",
      });
      setAttachments([]);
      setTemplateId("none");
    }
  }, [open, expense]);

  const { data: templates = [] } = useQuery({
    queryKey: ["expense-templates", tenant?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("expense_templates").select("*").eq("active", true).order("name");
      return data ?? [];
    },
    enabled: !!tenant && open,
  });

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    if (id === "none") return;
    const tpl = templates.find((x: any) => x.id === id);
    if (!tpl) return;
    setForm({
      category: tpl.category,
      amount: String(tpl.default_amount ?? ""),
      payment_method: tpl.payment_method,
      paid_at: new Date().toISOString().slice(0, 10),
      vendor: tpl.vendor ?? "",
      note: tpl.note ?? "",
    });
  };

  const moveAttachmentsFromTmp = async (expenseId: string): Promise<Attachment[]> => {
    if (!tenant) return attachments;
    const moved: Attachment[] = [];
    for (const a of attachments) {
      if (!a.path.includes(`/${tmpKey}/`)) { moved.push(a); continue; }
      const newPath = a.path.replace(`/${tmpKey}/`, `/${expenseId}/`);
      const { error } = await supabase.storage.from("expense-receipts").move(a.path, newPath);
      if (error) { moved.push(a); continue; }
      moved.push({ ...a, path: newPath });
    }
    return moved;
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      const payload: any = {
        category: form.category,
        amount: Number(form.amount) || 0,
        payment_method: form.payment_method,
        paid_at: new Date(form.paid_at).toISOString(),
        vendor: form.vendor || null,
        note: form.note || null,
        template_id: templateId !== "none" ? templateId : null,
      };
      if (isEdit) {
        payload.attachments = attachments;
        const { error } = await (supabase as any).from("expenses").update(payload).eq("id", expense.id);
        if (error) throw error;
      } else {
        const { data, error } = await (supabase as any).from("expenses").insert({
          ...payload,
          tenant_id: tenant.id,
          created_by: user?.id,
          attachments: [],
        }).select("id").single();
        if (error) throw error;
        const moved = await moveAttachmentsFromTmp(data.id);
        if (moved.length) {
          await (supabase as any).from("expenses").update({ attachments: moved }).eq("id", data.id);
        }
      }
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      onOpenChange(false);
      qc.invalidateQueries({ queryKey: ["expenses"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const ownerKey = isEdit ? expense.id : tmpKey;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? t("expenses.edit") : t("expenses.new")}</DialogTitle></DialogHeader>
        <div className="space-y-3 max-h-[70vh] overflow-y-auto pe-1">
          {!isEdit && templates.length > 0 && (
            <div className="space-y-1">
              <Label>{t("expenses.template.use")}</Label>
              <Select value={templateId} onValueChange={applyTemplate}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">—</SelectItem>
                  {templates.map((tpl: any) => (
                    <SelectItem key={tpl.id} value={tpl.id}>{tpl.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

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
              <Label>{t("expenses.amount")}</Label>
              <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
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

          <AttachmentUploader value={attachments} onChange={setAttachments} ownerKey={ownerKey} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !form.amount}>
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
