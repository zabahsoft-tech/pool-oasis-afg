import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const PAGE = 50;

export default function Audit() {
  const { t } = useTranslation();
  const [table, setTable] = useState<string>("all");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(0);

  const { data: rows = [] } = useQuery({
    queryKey: ["audit", table, date, page],
    queryFn: async () => {
      let q = supabase
        .from("audit_logs")
        .select("id, created_at, action, module, details, user_id")
        .order("created_at", { ascending: false })
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (table !== "all") q = q.eq("module", table);
      if (date) {
        const start = new Date(date + "T00:00:00").toISOString();
        const end = new Date(new Date(date + "T00:00:00").getTime() + 86400000).toISOString();
        q = q.gte("created_at", start).lt("created_at", end);
      }
      const { data } = await q;
      return data ?? [];
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("audit.title")}</h1>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-end">
          <div className="space-y-1">
            <Label>{t("audit.table")}</Label>
            <Select value={table} onValueChange={(v) => { setTable(v); setPage(0); }}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                <SelectItem value="customers">{t("nav.customers")}</SelectItem>
                <SelectItem value="memberships">{t("nav.memberships")}</SelectItem>
                <SelectItem value="sales">{t("reports.sales")}</SelectItem>
                <SelectItem value="products">{t("nav.products")}</SelectItem>
                <SelectItem value="packages">{t("nav.packages")}</SelectItem>
                <SelectItem value="cashbox_sessions">{t("reports.shifts")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>{t("reports.date")}</Label>
            <Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(0); }} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {rows.map((r: any) => (
                <li key={r.id} className="p-4 text-sm">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{r.action}</Badge>
                      <span className="font-mono text-xs text-muted-foreground">
                        {r.module}#{(r.details as any)?.row_id?.toString().slice(0, 8) ?? ""}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted-foreground">{t("audit.payload")}</summary>
                    <pre className="mt-2 text-xs bg-muted/50 rounded p-2 overflow-x-auto max-h-64">
                      {JSON.stringify(r.details, null, 2)}
                    </pre>
                  </details>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted-foreground">{t("audit.payload")}</summary>
                    <pre className="mt-2 text-xs bg-muted/50 rounded p-2 overflow-x-auto max-h-64">
                      {JSON.stringify(r.payload, null, 2)}
                    </pre>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
          {t("common.back")}
        </Button>
        <Button variant="outline" size="sm" disabled={rows.length < PAGE} onClick={() => setPage((p) => p + 1)}>
          {t("audit.next")}
        </Button>
      </div>
    </div>
  );
}
