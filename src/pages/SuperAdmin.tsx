import { appDate } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Building2, Download, Eye, Search, ArrowUpDown } from "lucide-react";
import { downloadCsv, toCsv } from "@/lib/csv";
import { TenantDetailDrawer } from "@/components/admin/TenantDetailDrawer";
import { ContactInbox } from "@/components/admin/ContactInbox";
import { TenantTrial } from "@/components/admin/TenantTrial";
import { PaymentsTab } from "@/components/admin/PaymentsTab";
import { PlansTab } from "@/components/admin/PlansTab";
import { CouponsTab } from "@/components/admin/CouponsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth/AuthContext";
import { toast } from "sonner";
import { PlatformHealthTab } from "@/components/admin/PlatformHealthTab";
import { BroadcastTab } from "@/components/admin/BroadcastTab";
import { JoinRequestsTab, useJoinRequests } from "@/components/admin/JoinRequestsTab";

const TONE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  active: "bg-emerald-500/10 text-emerald-600",
  suspended: "bg-rose-500/10 text-rose-600",
};
const PLAN_TONE: Record<string, string> = {
  free: "bg-slate-500/10 text-slate-600",
  pro: "bg-blue-500/10 text-blue-600",
  enterprise: "bg-violet-500/10 text-violet-600",
};

function todayMinus(days: number) {
  const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString().slice(0, 10);
}

type Tenant = {
  id: string; name: string; slug: string | null;
  city: string | null; phone: string | null; email: string | null;
  status: "pending" | "active" | "suspended";
  plan_tier: "free" | "pro" | "enterprise";
  customer_cap: number | null; staff_cap: number | null;
  monthly_fee: number; created_at: string;
  trial_ends_at: string | null;
};
type OverviewRow = {
  id: string; name: string; slug: string; status: string;
  revenue: number; sales: number; customers: number; visits: number;
};

type SortKey = "name" | "status" | "plan_tier" | "customers" | "revenue" | "visits" | "created_at";

export default function SuperAdmin() {
  const { t, i18n } = useTranslation();
  const { viewAsTenant } = useAuth();
  const joinCount = useJoinRequests().data?.length ?? 0;
  const [start, setStart] = useState(todayMinus(30));
  const [end, setEnd] = useState(todayMinus(0));
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [planFilter, setPlanFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [openTenantId, setOpenTenantId] = useState<string | null>(null);

  const { data: tenants = [] } = useQuery<Tenant[]>({
    queryKey: ["admin-tenants"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("id,name,slug,city,phone,email,status,plan_tier,customer_cap,staff_cap,monthly_fee,created_at,trial_ends_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as unknown as Tenant[]) ?? [];
    },
  });

  const { data: overview = [] } = useQuery({
    queryKey: ["admin-overview", start, end],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("analytics_super_admin_overview", {
        _start: start, _end: end,
      });
      if (error) throw error;
      return (data ?? []) as OverviewRow[];
    },
  });

  const overviewById = useMemo(() => {
    const m = new Map<string, OverviewRow>();
    overview.forEach((r) => m.set(r.id, r));
    return m;
  }, [overview]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const enriched = tenants.map((tn) => {
      const o = overviewById.get(tn.id);
      return {
        ...tn,
        revenue: o?.revenue ?? 0,
        sales: o?.sales ?? 0,
        customers: o?.customers ?? 0,
        visits: o?.visits ?? 0,
      };
    });
    const filtered = enriched.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (planFilter !== "all" && r.plan_tier !== planFilter) return false;
      if (!q) return true;
      return [r.name, r.slug, r.city, r.phone, r.email]
        .some((v) => (v ?? "").toLowerCase().includes(q));
    });
    filtered.sort((a, b) => {
      const av = (a as any)[sortKey];
      const bv = (b as any)[sortKey];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number" && typeof bv === "number") return sortDir === "asc" ? av - bv : bv - av;
      const cmp = String(av).localeCompare(String(bv));
      return sortDir === "asc" ? cmp : -cmp;
    });
    return filtered;
  }, [tenants, overviewById, search, statusFilter, planFilter, sortKey, sortDir]);

  const totals = useMemo(() => ({
    revenue: rows.reduce((s, r) => s + r.revenue, 0),
    customers: rows.reduce((s, r) => s + r.customers, 0),
    visits: rows.reduce((s, r) => s + r.visits, 0),
    monthly_fee: rows.reduce((s, r) => s + (r.monthly_fee || 0), 0),
  }), [rows]);

  const exportCsv = () => {
    const csv = toCsv(rows, [
      { key: "name", label: t("superAdmin.pool") },
      { key: "slug", label: t("superAdmin.slug") },
      { key: "city", label: t("common.city") },
      { key: "status", label: t("common.status") },
      { key: "plan_tier", label: t("superAdmin.plan") },
      { key: "monthly_fee", label: t("superAdmin.monthlyFee") },
      { key: "customers", label: t("superAdmin.customers") },
      { key: "customer_cap", label: t("superAdmin.customerCap") },
      { key: "revenue", label: t("superAdmin.revenue") },
      { key: "visits", label: t("superAdmin.visits") },
      { key: "created_at", label: t("superAdmin.created") },
    ]);
    downloadCsv(`tenants-${start}-to-${end}.csv`, csv);
  };

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir(k === "name" ? "asc" : "desc"); }
  };

  const handleViewAs = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await viewAsTenant(id);
      toast.success(t("superAdmin.viewingNow"));
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 text-start">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{t("superAdmin.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {rows.length} / {tenants.length} {t("superAdmin.tenants")}
          </p>
        </div>
      </div>

      <Tabs defaultValue="tenants" dir={i18n.dir()}>
        <div className="overflow-x-auto pb-1">
          <TabsList className="w-max min-w-full justify-start">
            <TabsTrigger value="tenants">{t("superAdmin.tabTenants")}</TabsTrigger>
            <TabsTrigger value="payments">{t("superAdmin.tabPayments")}</TabsTrigger>
            <TabsTrigger value="plans">{t("superAdmin.tabPlans")}</TabsTrigger>
            <TabsTrigger value="coupons">{t("superAdmin.tabCoupons")}</TabsTrigger>
            <TabsTrigger value="health">{t("superAdmin.tabHealth")}</TabsTrigger>
            <TabsTrigger value="broadcast">{t("superAdmin.tabBroadcast")}</TabsTrigger>
            <TabsTrigger value="contact">{t("websiteContact.inbox")}</TabsTrigger>
            <TabsTrigger value="join" className="gap-1.5">{t("joinReq.tab")}{joinCount > 0 && <span className="rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{joinCount}</span>}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="tenants" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t("superAdmin.totalRevenue")}</div><div className="text-xl font-semibold"><bdi dir="ltr">{totals.revenue.toLocaleString(i18n.language)}</bdi></div></CardContent></Card>
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t("superAdmin.totalCustomers")}</div><div className="text-xl font-semibold"><bdi dir="ltr">{totals.customers.toLocaleString(i18n.language)}</bdi></div></CardContent></Card>
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t("superAdmin.totalVisits")}</div><div className="text-xl font-semibold"><bdi dir="ltr">{totals.visits.toLocaleString(i18n.language)}</bdi></div></CardContent></Card>
            <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">{t("superAdmin.mrr")}</div><div className="text-xl font-semibold"><bdi dir="ltr">{totals.monthly_fee.toLocaleString(i18n.language)}</bdi></div></CardContent></Card>
          </div>

          <Card>
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle className="text-base">{t("superAdmin.directory")}</CardTitle>
                <Button size="sm" variant="outline" onClick={exportCsv}>
                  <Download className="h-4 w-4 me-2" />CSV
                </Button>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input className="ps-8" placeholder={t("superAdmin.searchPlaceholder")}
                    value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">{t("common.status")}</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="h-9 w-[140px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("common.all")}</SelectItem>
                      <SelectItem value="pending">{t("superAdmin.pending")}</SelectItem>
                      <SelectItem value="active">{t("superAdmin.active")}</SelectItem>
                      <SelectItem value="suspended">{t("superAdmin.suspended")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">{t("superAdmin.plan")}</Label>
                  <Select value={planFilter} onValueChange={setPlanFilter}>
                    <SelectTrigger className="h-9 w-[140px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("common.all")}</SelectItem>
                      <SelectItem value="free">{t("superAdmin.planName.free")}</SelectItem>
                      <SelectItem value="pro">{t("superAdmin.planName.pro")}</SelectItem>
                      <SelectItem value="enterprise">{t("superAdmin.planName.enterprise")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">{t("common.from")}</Label>
                  <Input dir="ltr" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-9 text-start" />
                </div>
                <div>
                  <Label className="text-xs">{t("common.to")}</Label>
                  <Input dir="ltr" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-9 text-start" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-sm">
                  <thead>
                    <tr className="text-muted-foreground border-b">
                      <Th label={t("superAdmin.pool")} k="name" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                      <Th label={t("common.status")} k="status" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                      <Th label={t("superAdmin.plan")} k="plan_tier" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                      <th className="py-2 px-3 text-start font-medium">{t("tenantTrial.title")}</th>
                      <Th label={t("superAdmin.customers")} k="customers" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} align="end" />
                      <Th label={t("superAdmin.revenue")} k="revenue" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} align="end" />
                      <Th label={t("superAdmin.visits")} k="visits" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} align="end" />
                      <Th label={t("superAdmin.created")} k="created_at" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
                      <th className="py-2 px-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const overCap = r.customer_cap !== null && r.customers >= r.customer_cap;
                      return (
                        <tr key={r.id} className="border-b hover:bg-accent/40 cursor-pointer"
                          onClick={() => setOpenTenantId(r.id)}>
                          <td className="py-3 px-3 text-start">
                            <div className="font-medium">{r.name}</div>
                            <div className="text-xs text-muted-foreground"><bdi dir="ltr">{r.slug || "—"}</bdi> · {r.city || "—"}</div>
                          </td>
                          <td className="py-3 px-3 text-start">
                            <Badge className={TONE[r.status]} variant="secondary">{t(`superAdmin.${r.status}`)}</Badge>
                          </td>
                          <td className="py-3 px-3 text-start">
                            <Badge className={PLAN_TONE[r.plan_tier]} variant="secondary">{t(`superAdmin.planName.${r.plan_tier}`)}</Badge>
                          </td>
                          <td className="py-3 px-3 text-start"><TenantTrial endsAt={r.trial_ends_at} /></td>
                          <td className="py-3 px-3 text-end">
                            <bdi dir="ltr" className={overCap ? "text-rose-600 font-medium" : ""}>
                              {r.customers}
                              {r.customer_cap !== null && (
                                <span className="text-muted-foreground"> / {r.customer_cap}</span>
                              )}
                            </bdi>
                          </td>
                          <td className="py-3 px-3 text-end"><bdi dir="ltr">{r.revenue.toLocaleString(i18n.language)}</bdi></td>
                          <td className="py-3 px-3 text-end"><bdi dir="ltr">{r.visits.toLocaleString(i18n.language)}</bdi></td>
                          <td className="py-3 px-3 text-start text-xs text-muted-foreground whitespace-nowrap">
                            <bdi dir="ltr">{appDate(new Date(r.created_at), i18n.language)}</bdi>
                          </td>
                          <td className="py-3 px-3 text-end">
                            <Button size="sm" variant="ghost" aria-label={t("superAdmin.viewAs")} onClick={(e) => handleViewAs(r.id, e)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                    {rows.length === 0 && (
                      <tr><td colSpan={9} className="py-6 text-center text-muted-foreground">—</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments" className="mt-4"><PaymentsTab /></TabsContent>
        <TabsContent value="plans" className="mt-4"><PlansTab /></TabsContent>
        <TabsContent value="coupons" className="mt-4"><CouponsTab /></TabsContent>
        <TabsContent value="health" className="mt-4"><PlatformHealthTab /></TabsContent>
        <TabsContent value="broadcast" className="mt-4"><BroadcastTab /></TabsContent>
        <TabsContent value="contact" className="mt-4"><ContactInbox /></TabsContent>
        <TabsContent value="join" className="mt-4"><JoinRequestsTab /></TabsContent>
      </Tabs>

      <TenantDetailDrawer tenantId={openTenantId} onClose={() => setOpenTenantId(null)} />
    </div>
  );
}

function Th({
  label, k, sortKey, sortDir, onSort, align = "start",
}: {
  label: string; k: SortKey;
  sortKey: SortKey; sortDir: "asc" | "desc";
  onSort: (k: SortKey) => void;
  align?: "start" | "end";
}) {
  const active = sortKey === k;
  return (
    <th className={`py-2 px-3 font-medium ${align === "end" ? "text-end" : "text-start"}`}>
      <button className={`inline-flex items-center gap-1 hover:text-foreground ${active ? "text-foreground" : ""}`}
        onClick={() => onSort(k)}>
        {label}
        <ArrowUpDown className={`h-3 w-3 ${active ? "opacity-100" : "opacity-40"}`} />
        {active && <span className="text-xs">{sortDir === "asc" ? "↑" : "↓"}</span>}
      </button>
    </th>
  );
}
