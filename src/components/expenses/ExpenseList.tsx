import { appDate } from '@/lib/dates/calendar';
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

  const confirmDelete = (row: any) => {
    if (confirm(t("common.delete"))) del.mutate(row);
  };

  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y md:hidden">
          {rows.map((row) => {
            const attachments = (row.attachments ?? []).length;
            return (
              <article key={row.id} className="space-y-3 p-4 text-start">
                <div className="flex items-start justify-between gap-3">
                  <Badge variant="outline">{t(`expenses.cat.${row.category}`)}</Badge>
                  <bdi dir="ltr" className="text-lg font-semibold">{row.amount.toLocaleString()} ؋</bdi>
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                  <div><dt className="text-xs text-muted-foreground">{t("expenses.method", "Method")}</dt><dd>{t(`expenses.method_${row.payment_method}`)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">{t("expenses.paidAt")}</dt><dd><bdi dir="ltr">{appDate(new Date(row.paid_at), i18n.language)}</bdi></dd></div>
                  {row.vendor && <div className="col-span-2"><dt className="text-xs text-muted-foreground">{t("expenses.vendor", "Vendor")}</dt><dd dir="auto" className="break-words">{row.vendor}</dd></div>}
                  {row.note && <div className="col-span-2"><dt className="text-xs text-muted-foreground">{t("expenses.note", "Note")}</dt><dd dir="auto" className="break-words text-muted-foreground">{row.note}</dd></div>}
                </dl>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    {attachments > 0 ? <><Paperclip className="h-3.5 w-3.5" /><bdi>{attachments}</bdi></> : "—"}
                  </span>
                  {(canWrite || canDelete) && <div className="flex gap-2">
                    {canWrite && <Button variant="outline" size="sm" onClick={() => onEdit(row)}><Pencil className="h-4 w-4 me-1" />{t("common.edit")}</Button>}
                    {canDelete && <Button variant="ghost" size="sm" className="text-destructive" disabled={del.isPending} onClick={() => confirmDelete(row)}><Trash2 className="h-4 w-4 me-1" />{t("common.delete")}</Button>}
                  </div>}
                </div>
              </article>
            );
          })}
        </div>

        <div className="hidden md:block">
          <Table dir={i18n.dir()} className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>{t("expenses.category", "Category")}</TableHead>
                <TableHead>{t("expenses.amount")}</TableHead>
                <TableHead>{t("expenses.method", "Method")}</TableHead>
                <TableHead>{t("expenses.vendor", "Vendor")}</TableHead>
                <TableHead>{t("expenses.paidAt")}</TableHead>
                {(canWrite || canDelete) && <TableHead className="text-end"><span className="sr-only">{t("common.actions", "Actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const attachments = (row.attachments ?? []).length;
                return (
                  <TableRow key={row.id}>
                    <TableCell><Badge variant="outline">{t(`expenses.cat.${row.category}`)}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap font-medium">
                      <bdi dir="ltr">{row.amount.toLocaleString()} ؋</bdi>
                      {attachments > 0 && <span className="ms-2 inline-flex items-center gap-1 text-xs text-muted-foreground"><Paperclip className="h-3 w-3" /><bdi>{attachments}</bdi></span>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{t(`expenses.method_${row.payment_method}`)}</TableCell>
                    <TableCell className="max-w-[260px] truncate text-muted-foreground"><bdi dir="auto">{row.vendor}{row.vendor && row.note ? " — " : ""}{row.note}</bdi></TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground"><bdi dir="ltr">{appDate(new Date(row.paid_at), i18n.language)}</bdi></TableCell>
                    {(canWrite || canDelete) && <TableCell className="whitespace-nowrap text-end">
                      {canWrite && <Button variant="ghost" size="icon" aria-label={t("common.edit")} onClick={() => onEdit(row)}><Pencil className="h-4 w-4" /></Button>}
                      {canDelete && <Button variant="ghost" size="icon" aria-label={t("common.delete")} disabled={del.isPending} onClick={() => confirmDelete(row)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                    </TableCell>}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
