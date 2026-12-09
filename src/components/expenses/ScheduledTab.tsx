import { useTranslation } from "react-i18next";
import { appDate } from '@/lib/dates/calendar';
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, CalendarClock } from "lucide-react";
import { toast } from "sonner";

export function ScheduledTab() {
  const { t } = useTranslation();
  const { tenant, canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const isAdmin = canManageAccounting;

  const { data: rows = [] } = useQuery({
    queryKey: ["expense-templates-scheduled", tenant?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("expense_templates").select("*")
        .neq("recurrence", "none").order("next_run_at", { ascending: true });
      return data ?? [];
    },
    enabled: !!tenant,
  });

  const today = new Date().toISOString().slice(0, 10);
  const dueCount = rows.filter((r: any) => r.active && r.next_run_at && r.next_run_at <= today).length;

  const runOne = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.rpc as any)("create_expense_from_template", { _template_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-templates-scheduled"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const runAll = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase.rpc as any)("run_due_expense_templates");
      if (error) throw error;
      return data as number;
    },
    onSuccess: (n) => {
      toast.success(t("expenses.template.ranCount", { n }));
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-templates-scheduled"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <CalendarClock className="h-4 w-4" />
          {dueCount > 0 ? <Badge variant="destructive">{dueCount} {t("expenses.template.due")}</Badge> : <span>{t("expenses.template.allCaughtUp")}</span>}
        </div>
        {isAdmin && (
          <Button size="sm" disabled={dueCount === 0 || runAll.isPending} onClick={() => runAll.mutate()}>
            <Play className="h-4 w-4 me-2" />{t("expenses.template.runAllDue")}
          </Button>
        )}
      </div>

      {!rows.length ? (
        <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">
          {t("expenses.template.emptyScheduled")}
        </CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y">
              {rows.map((r: any) => {
                const due = r.active && r.next_run_at && r.next_run_at <= today;
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{r.name}</span>
                        <Badge variant="outline" className="text-xs">{t(`expenses.template.${r.recurrence}`)}</Badge>
                        {!r.active && <Badge variant="secondary" className="text-xs">{t("expenses.template.inactive")}</Badge>}
                        {due && <Badge variant="destructive" className="text-xs">{t("expenses.template.due")}</Badge>}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-x-1 gap-y-1 text-xs text-muted-foreground">
                        <bdi dir="ltr">{r.default_amount.toLocaleString()} ؋</bdi>
                        <span>· {t("expenses.template.nextRun")}: <bdi>{r.next_run_at ? appDate(r.next_run_at) : "—"}</bdi></span>
                        {r.last_run_at && <span>· {t("expenses.template.lastRun")}: <bdi>{appDate(r.last_run_at)}</bdi></span>}
                      </div>
                    </div>
                    {isAdmin && (
                      <Button size="sm" variant="outline" disabled={!r.active || runOne.isPending} onClick={() => runOne.mutate(r.id)}>
                        <Play className="h-3.5 w-3.5 me-1" />{t("expenses.template.runNow")}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
