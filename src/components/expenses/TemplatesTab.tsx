import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Zap, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { TemplateFormDialog } from "./TemplateFormDialog";

export function TemplatesTab() {
  const { t } = useTranslation();
  const { tenant, canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const isAdmin = canManageAccounting;
  const canQuickAdd = canManageAccounting;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const { data: templates = [] } = useQuery({
    queryKey: ["expense-templates", tenant?.id],
    queryFn: async () => {
      const { data } = await (supabase as any).from("expense_templates").select("*").order("name");
      return data ?? [];
    },
    enabled: !!tenant,
  });

  const quickAdd = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.rpc as any)("create_expense_from_template", { _template_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-templates"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("expense_templates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expense-templates"] }),
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("expenses.template.subtitle")}</p>
        {isAdmin && (
          <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus className="h-4 w-4 me-2" />{t("expenses.template.new")}
          </Button>
        )}
      </div>

      {!templates.length ? (
        <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">
          {t("expenses.template.empty")}
        </CardContent></Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {templates.map((tpl: any) => (
            <Card key={tpl.id} className={!tpl.active ? "opacity-60" : ""}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold truncate">{tpl.name}</h3>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <Badge variant="outline" className="text-xs">{t(`expenses.cat.${tpl.category}`)}</Badge>
                      {tpl.recurrence !== "none" && (
                        <Badge variant="secondary" className="text-xs">{t(`expenses.template.${tpl.recurrence}`)}</Badge>
                      )}
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <bdi dir="ltr" className="block font-bold">{tpl.default_amount.toLocaleString()} ؋</bdi>
                    <div className="text-xs text-muted-foreground">{t(`expenses.method_${tpl.payment_method}`)}</div>
                  </div>
                </div>
                {tpl.vendor && <p className="text-xs text-muted-foreground truncate">{tpl.vendor}</p>}

                <div className="flex items-center gap-1 pt-2 border-t">
                  {canQuickAdd && (
                    <Button size="sm" className="flex-1" onClick={() => quickAdd.mutate(tpl.id)} disabled={quickAdd.isPending || !tpl.active}>
                      <Zap className="h-3.5 w-3.5 me-1" />{t("expenses.template.quickAdd")}
                    </Button>
                  )}
                  {isAdmin && (
                    <>
                      <Button size="icon" variant="ghost" onClick={() => { setEditing(tpl); setOpen(true); }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => { if (confirm(t("common.delete"))) del.mutate(tpl.id); }}>
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <TemplateFormDialog open={open} onOpenChange={setOpen} template={editing} />
    </div>
  );
}
