import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Building2, Download } from "lucide-react";
import { downloadCsv, toCsv } from "@/lib/csv";

const TONE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  active: "bg-emerald-500/10 text-emerald-600",
  suspended: "bg-rose-500/10 text-rose-600",
};

function todayMinus(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

type OverviewRow = {
  id: string; name: string; slug: string; status: string;
  revenue: number; sales: number; customers: number; visits: number;
};

export default function SuperAdmin() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [start, setStart] = useState(todayMinus(30));
  const [end, setEnd] = useState(todayMinus(0));

  const { data: tenants = [] } = useQuery({
    queryKey: ["all-tenants"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("id, name, city, phone, email, status, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: overview = [] } = useQuery({
    queryKey: ["sa-overview", start, end],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("analytics_super_admin_overview", {
        _start: start,
        _end: end,
      });
      if (error) throw error;
      return (data ?? []) as OverviewRow[];
    },
  });

  const totals = useMemo(() => ({
    revenue: overview.reduce((s, r) => s + r.revenue, 0),
    customers: overview.reduce((s, r) => s + r.customers, 0),
    visits: overview.reduce((s, r) => s + r.visits, 0),
  }), [overview]);

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "active" | "suspended" | "pending" }) => {
      const { error } = await supabase.from("tenants").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Updated"); qc.invalidateQueries({ queryKey: ["all-tenants"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const groups = {
    pending: tenants.filter((t) => t.status === "pending"),
    active: tenants.filter((t) => t.status === "active"),
    suspended: tenants.filter((t) => t.status === "suspended"),
  };

  const exportOverview = () => {
    const csv = toCsv(overview, [
      { key: "name", label: "Pool" },
      { key: "slug", label: "Slug" },
      { key: "status", label: "Status" },
      { key: "revenue", label: "Revenue" },
      { key: "sales", label: "Sales" },
      { key: "customers", label: "Customers" },
      { key: "visits", label: "Visits" },
    ]);
    downloadCsv(`cross-tenant-${start}-to-${end}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("superAdmin.title")}</h1>
          <p className="text-sm text-muted-foreground">{tenants.length} total</p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base">{t("superAdmin.overview")}</CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <div>
              <Label className="text-xs">{t("common.from")}</Label>
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-8" />
            </div>
            <div>
              <Label className="text-xs">{t("common.to")}</Label>
              <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-8" />
            </div>
            <Button size="sm" variant="outline" onClick={exportOverview}>
              <Download className="h-4 w-4 me-2" />CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3 mb-3 text-sm">
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">{t("superAdmin.totalRevenue")}</div>
              <div className="text-xl font-semibold">{totals.revenue.toLocaleString()}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">{t("superAdmin.totalCustomers")}</div>
              <div className="text-xl font-semibold">{totals.customers}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground">{t("superAdmin.totalVisits")}</div>
              <div className="text-xl font-semibold">{totals.visits}</div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="text-start py-1 px-2">{t("superAdmin.pool")}</th>
                  <th className="text-start py-1 px-2">{t("common.status")}</th>
                  <th className="text-end py-1 px-2">{t("superAdmin.revenue")}</th>
                  <th className="text-end py-1 px-2">{t("superAdmin.sales")}</th>
                  <th className="text-end py-1 px-2">{t("superAdmin.customers")}</th>
                  <th className="text-end py-1 px-2">{t("superAdmin.visits")}</th>
                </tr>
              </thead>
              <tbody>
                {overview.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-1 px-2 font-medium">{r.name}</td>
                    <td className="py-1 px-2"><Badge className={TONE[r.status]} variant="secondary">{r.status}</Badge></td>
                    <td className="py-1 px-2 text-end">{r.revenue.toLocaleString()}</td>
                    <td className="py-1 px-2 text-end">{r.sales}</td>
                    <td className="py-1 px-2 text-end">{r.customers}</td>
                    <td className="py-1 px-2 text-end">{r.visits}</td>
                  </tr>
                ))}
                {overview.length === 0 && (
                  <tr><td colSpan={6} className="py-3 text-center text-muted-foreground">—</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {(["pending", "active", "suspended"] as const).map((group) => (
        <Card key={group}>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              {t(`superAdmin.${group}`)} <span className="text-muted-foreground text-sm">({groups[group].length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {groups[group].length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              <ul className="divide-y">
                {groups[group].map((tn) => (
                  <li key={tn.id} className="flex items-center justify-between gap-3 py-3 flex-wrap">
                    <div>
                      <div className="font-medium">{tn.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {tn.city || "—"} · {tn.phone || tn.email || "—"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={TONE[tn.status]} variant="secondary">{tn.status}</Badge>
                      {tn.status !== "active" && (
                        <Button size="sm" onClick={() => setStatus.mutate({ id: tn.id, status: "active" })}>
                          {tn.status === "suspended" ? t("superAdmin.reactivate") : t("superAdmin.approve")}
                        </Button>
                      )}
                      {tn.status === "active" && (
                        <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: tn.id, status: "suspended" })}>
                          {t("superAdmin.suspend")}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
