import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Paperclip, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function ExpenseList({ rows, onEdit }: { rows: any[]; onEdit: (e: any) => void }) {
  const { t, i18n } = useTranslation();
  const { canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const canWrite = canManageAccounting;
  const canDelete = canManageAccounting;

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
        <Table dir={i18n.dir()} className="min-w-[540px]">
          <TableHeader>
            <TableRow>
              <TableHead>{t("expenses.category", "Category")}</TableHead>
              <TableHead>{t("expenses.amount")}</TableHead>
              <TableHead className="hidden sm:table-cell">{t("expenses.method", "Method")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("expenses.vendor", "Vendor")}</TableHead>
              <TableHead>{t("expenses.paidAt")}</TableHead>
              {(canWrite || canDelete) && <TableHead className="text-end" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const attCount = (r.attachments ?? []).length;
              return (
                <TableRow key={r.id}>
                  <TableCell><Badge variant="outline">{t(`expenses.cat.${r.category}`)}</Badge></TableCell>
                  <TableCell className="font-medium whitespace-nowrap">
                    <bdi dir="ltr">{r.amount.toLocaleString()} ؋</bdi>
                    {attCount > 0 && (
                      <span className="ms-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Paperclip className="h-3 w-3" /><bdi>{attCount}</bdi>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">{t(`expenses.method_${r.payment_method}`)}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground max-w-[260px] truncate">
                    <bdi dir="auto">{r.vendor}{r.vendor && r.note ? " — " : ""}{r.note}</bdi>
                  </TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap"><bdi dir="ltr">{new Date(r.paid_at).toLocaleDateString(i18n.language)}</bdi></TableCell>
                  {(canWrite || canDelete) && (
                    <TableCell className="text-end whitespace-nowrap">
                      {canWrite && (
                        <Button variant="ghost" size="icon" onClick={() => onEdit(r)}><Pencil className="h-4 w-4" /></Button>
                      )}
                      {canDelete && (
                        <Button variant="ghost" size="icon" onClick={() => { if (confirm(t("common.delete"))) del.mutate(r); }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
