import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download } from "lucide-react";
import { toCsv, downloadCsv } from "@/lib/csv";

export default function VisitsHistory() {
  const { t, i18n } = useTranslation();
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);

  const { data: rows = [] } = useQuery({
    queryKey: ["visits-history", from, to],
    queryFn: async () => {
      const start = new Date(from + "T00:00:00").toISOString();
      const end = new Date(new Date(to + "T00:00:00").getTime() + 86400000).toISOString();
      const { data } = await supabase.from("visits")
        .select("id, entry_time, exit_time, customers(full_name, member_code), pool_keys(key_code)")
        .gte("entry_time", start).lt("entry_time", end)
        .order("entry_time", { ascending: false })
        .limit(500);
      return data ?? [];
    },
  });

  const exportCsv = () => {
    const csv = toCsv(rows.map((v: any) => ({
      entry: v.entry_time, exit: v.exit_time ?? "",
      customer: v.customers?.full_name ?? "",
      member_code: v.customers?.member_code ?? "",
      key: v.pool_keys?.key_code ?? "",
      duration_min: v.exit_time
        ? Math.round((new Date(v.exit_time).getTime() - new Date(v.entry_time).getTime()) / 60000)
        : "",
    })), [
      { key: "entry", label: "Entry" },
      { key: "exit", label: "Exit" },
      { key: "customer", label: "Customer" },
      { key: "member_code", label: "Member code" },
      { key: "key", label: "Key" },
      { key: "duration_min", label: "Duration (min)" },
    ]);
    downloadCsv(`visits-${from}_${to}.csv`, csv);
  };

  return (
    <div dir={i18n.dir()} className="min-w-0 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("visits.history")}</h1>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1"><Label>{t("visits.from")}</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="space-y-1"><Label>{t("visits.to")}</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <Button variant="outline" onClick={exportCsv}>
            <Download className="h-4 w-4 me-2" />{t("common.export")}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{rows.length} {t("visits.title")}</CardTitle></CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {rows.map((v: any) => {
                const dur = v.exit_time
                  ? Math.round((new Date(v.exit_time).getTime() - new Date(v.entry_time).getTime()) / 60000)
                  : null;
                return (
                  <li key={v.id} className="py-2 flex flex-wrap items-center justify-between text-sm gap-3">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{v.customers?.full_name ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">
                        <bdi>{v.customers?.member_code}</bdi> · {t("keys.code")}: <bdi>{v.pool_keys?.key_code ?? "—"}</bdi>
                      </div>
                    </div>
                    <div className="text-xs text-end">
                      <div><bdi>{new Date(v.entry_time).toLocaleString(i18n.language)}</bdi></div>
                      {v.exit_time ? (
                        <Badge variant="outline">{dur} {t("common.minutes")}</Badge>
                      ) : (
                        <Badge>{t("visits.currentInside")}</Badge>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
