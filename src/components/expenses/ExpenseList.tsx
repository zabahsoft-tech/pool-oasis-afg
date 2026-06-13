import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Paperclip, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

export function ExpenseList({ rows, onEdit }: { rows: any[]; onEdit: (e: any) => void }) {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const qc = useQueryClient();
  const canWrite = roles.includes("tenant_admin") || roles.includes("shopkeeper");
  const canDelete = roles.includes("tenant_admin");

  const del = useMutation({
    mutationFn: async (row: any) => {
      const paths = (row.attachments ?? []).map((a: any) => a.path);
      if (paths.length) await supabase.storage.from("expense-receipts").remove(paths);
      const { error } = await (supabase as any).from("expenses").delete().eq("id", row.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["expenses"] }),
    onError: (e: any) => toast.error(e.message),
  });

  if (!rows.length) {
    return <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">—</CardContent></Card>;
  }

  return (
    <Card>
      <CardContent className="p-0">
        <ul className="divide-y">
          {rows.map((r) => {
            const attCount = (r.attachments ?? []).length;
            return (
              <li key={r.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline">{t(`expenses.cat.${r.category}`)}</Badge>
                    <span className="font-medium">{r.amount} ؋</span>
                    <span className="text-xs text-muted-foreground">· {t(`expenses.method_${r.payment_method}`)}</span>
                    {attCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Paperclip className="h-3 w-3" />{attCount}
                      </span>
                    )}
                  </div>
                  {(r.vendor || r.note) && (
                    <div className="text-xs text-muted-foreground truncate mt-0.5">
                      {r.vendor}{r.vendor && r.note ? " — " : ""}{r.note}
                    </div>
                  )}
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(r.paid_at).toLocaleDateString()}
                </div>
                {canWrite && (
                  <Button variant="ghost" size="icon" onClick={() => onEdit(r)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
                {canDelete && (
                  <Button variant="ghost" size="icon" onClick={() => { if (confirm(t("common.delete"))) del.mutate(r); }}>
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
