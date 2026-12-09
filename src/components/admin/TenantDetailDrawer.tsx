import { appDate, appDateTime } from '@/lib/dates/calendar';
import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Eye, Trash2, Save } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { TenantUsersTab } from "@/components/admin/TenantUsersTab";
import { callTenantBilling, type Plan } from "@/lib/billing";

type Tenant = {
  id: string;
  name: string;
  slug: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  status: "pending" | "active" | "suspended";
  plan_tier: "free" | "pro" | "enterprise";
  plan_id: string | null;
  paid_until: string | null;
  customer_cap: number | null;
  staff_cap: number | null;
  monthly_fee: number;
  billing_notes: string | null;
  created_at: string;
};

type Usage = {
  customers: number; customer_cap: number | null;
  staff: number; staff_cap: number | null;
  memberships_active: number; revenue_30d: number;
  visits_30d: number; open_shifts: number;
};

const TONE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  active: "bg-emerald-500/10 text-emerald-600",
  suspended: "bg-rose-500/10 text-rose-600",
};

export function TenantDetailDrawer({
  tenantId,
  onClose,
}: {
  tenantId: string | null;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { viewAsTenant } = useAuth();
  const open = !!tenantId;

  const { data: tenant } = useQuery<Tenant | null>({
    enabled: open,
    queryKey: ["admin-tenant", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("id,name,slug,city,phone,email,status,plan_tier,plan_id,paid_until,customer_cap,staff_cap,monthly_fee,billing_notes,created_at")
        .eq("id", tenantId!)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as Tenant) ?? null;
    },
  });

  const { data: usage } = useQuery<Usage>({
    enabled: open,
    queryKey: ["admin-tenant-usage", tenantId],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("tenant_usage", { _tenant_id: tenantId });
      if (error) throw error;
      return data as Usage;
    },
  });

  const { data: activity = [] } = useQuery({
    enabled: open,
    queryKey: ["admin-tenant-activity", tenantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id,created_at,action,module,details")
        .eq("tenant_id", tenantId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: plans = [] } = useQuery<Plan[]>({
    enabled: open,
    queryKey: ["admin-tenant-plan-options"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select("*").order("monthly_fee");
      if (error) throw error;
      return (data ?? []) as Plan[];
    },
  });

  // Edit forms — kept local so they can be tweaked without firing per-keystroke saves.
  const [details, setDetails] = useState<Partial<Tenant>>({});
  const [plan, setPlan] = useState<Partial<Tenant>>({});
  useEffect(() => {
    if (tenant) {
      setDetails({
        name: tenant.name, slug: tenant.slug, city: tenant.city,
        phone: tenant.phone, email: tenant.email, status: tenant.status,
      });
      setPlan({
        plan_id: tenant.plan_id,
        paid_until: tenant.paid_until,
        billing_notes: tenant.billing_notes,
      });
    }
  }, [tenant?.id]);

  const saveDetails = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("tenants").update(normalizePhoneFields(details)).eq("id", tenantId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["admin-tenant", tenantId] });
      qc.invalidateQueries({ queryKey: ["admin-tenants"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const savePlan = useMutation({
    mutationFn: async () => {
      if (!plan.plan_id) throw new Error("plan_not_available");
      await callTenantBilling({
        action: "admin_set_plan",
        tenant_id: tenantId!,
        plan_id: plan.plan_id,
        paid_until: plan.paid_until ?? null,
      });
      const { error } = await supabase.from("tenants")
        .update({ billing_notes: plan.billing_notes ?? null })
        .eq("id", tenantId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["admin-tenant", tenantId] });
      qc.invalidateQueries({ queryKey: ["admin-tenants"] });
      qc.invalidateQueries({ queryKey: ["admin-tenant-usage", tenantId] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async (status: "active" | "suspended" | "pending") => {
      const { error } = await supabase.from("tenants").update({ status }).eq("id", tenantId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.saved"));
      qc.invalidateQueries({ queryKey: ["admin-tenant", tenantId] });
      qc.invalidateQueries({ queryKey: ["admin-tenants"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [confirmText, setConfirmText] = useState("");
  const deleteTenant = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("delete_tenant_if_empty", { _tenant_id: tenantId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("superAdmin.deleted"));
      qc.invalidateQueries({ queryKey: ["admin-tenants"] });
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleViewAs = async () => {
    try {
      await viewAsTenant(tenantId!);
      toast.success(t("superAdmin.viewingAs") + ": " + tenant?.name);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const capBar = (used: number, cap: number | null) => {
    if (cap === null) return <span className="text-xs text-muted-foreground">∞</span>;
    const pct = Math.min(100, Math.round((used / Math.max(cap, 1)) * 100));
    return (
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span>{used} / {cap}</span>
          <span className={used > cap ? "text-rose-600 font-medium" : "text-muted-foreground"}>{pct}%</span>
        </div>
        <Progress value={pct} className={used > cap ? "[&>div]:bg-rose-500" : ""} />
      </div>
    );
  };

  const selectedPlan = plans.find((item) => item.id === plan.plan_id) ?? null;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <SheetTitle className="flex items-center gap-2">
              {tenant?.name ?? "—"}
              {tenant && <Badge className={TONE[tenant.status]} variant="secondary">{t(`superAdmin.${tenant.status}`)}</Badge>}
            </SheetTitle>
            <Button size="sm" variant="default" onClick={handleViewAs} disabled={!tenant}>
              <Eye className="h-4 w-4 me-1" /> {t("superAdmin.viewAs")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground"><bdi dir="ltr">{tenant?.slug || "—"}</bdi></p>
        </SheetHeader>

        <Tabs defaultValue="overview" className="mt-4" dir={i18n.dir()}>
          <div className="overflow-x-auto pb-1">
            <TabsList className="w-max min-w-full justify-start">
              <TabsTrigger value="overview">{t("superAdmin.tabOverview")}</TabsTrigger>
              <TabsTrigger value="details">{t("superAdmin.tabDetails")}</TabsTrigger>
              <TabsTrigger value="plan">{t("superAdmin.tabPlan")}</TabsTrigger>
              <TabsTrigger value="users">{t("superAdmin.tabUsers")}</TabsTrigger>
              <TabsTrigger value="activity">{t("superAdmin.tabActivity")}</TabsTrigger>
              <TabsTrigger value="danger">{t("superAdmin.tabDanger")}</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview" className="space-y-3 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <Kpi label={t("superAdmin.customers")} value={usage?.customers ?? 0} />
              <Kpi label={t("superAdmin.activeMemberships")} value={usage?.memberships_active ?? 0} />
              <Kpi label={t("superAdmin.revenue30d")} value={(usage?.revenue_30d ?? 0).toLocaleString()} />
              <Kpi label={t("superAdmin.visits30d")} value={usage?.visits_30d ?? 0} />
              <Kpi label={t("superAdmin.openShifts")} value={usage?.open_shifts ?? 0} />
              <Kpi label={t("superAdmin.created")} value={tenant ? appDate(new Date(tenant.created_at), i18n.language) : "—"} />
            </div>
            <div className="rounded-lg border p-3 text-sm space-y-1">
              <div><span className="text-muted-foreground">{t("common.phone")}:</span> <bdi dir="ltr">{tenant?.phone || "—"}</bdi></div>
              <div><span className="text-muted-foreground">{t("common.email")}:</span> <bdi dir="ltr">{tenant?.email || "—"}</bdi></div>
              <div><span className="text-muted-foreground">{t("common.city")}:</span> {tenant?.city || "—"}</div>
            </div>
          </TabsContent>

          <TabsContent value="details" className="space-y-3 pt-4">
            <Field label={t("superAdmin.pool")}>
              <Input value={details.name ?? ""} onChange={(e) => setDetails({ ...details, name: e.target.value })} />
            </Field>
            <Field label={t("superAdmin.slug")}>
              <Input dir="ltr" className="text-start" value={details.slug ?? ""} onChange={(e) => setDetails({ ...details, slug: e.target.value })} />
            </Field>
            <Field label={t("common.city")}>
              <Input value={details.city ?? ""} onChange={(e) => setDetails({ ...details, city: e.target.value })} />
            </Field>
            <Field label={t("common.phone")}>
              <PhoneInput dir="ltr" className="text-start" value={details.phone ?? ""} onChange={(e) => setDetails({ ...details, phone: e.target.value })} />
            </Field>
            <Field label={t("common.email")}>
              <Input dir="ltr" className="text-start" type="email" value={details.email ?? ""} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
            </Field>
            <Field label={t("common.status")}>
              <Select dir={i18n.dir()} value={details.status ?? "pending"} onValueChange={(v) => setDetails({ ...details, status: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">{t("superAdmin.pending")}</SelectItem>
                  <SelectItem value="active">{t("superAdmin.active")}</SelectItem>
                  <SelectItem value="suspended">{t("superAdmin.suspended")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Button onClick={() => saveDetails.mutate()} disabled={saveDetails.isPending}>
              <Save className="h-4 w-4 me-1" /> {t("common.save")}
            </Button>
          </TabsContent>

          <TabsContent value="plan" className="space-y-3 pt-4">
            <Field label={t("superAdmin.planTier")}>
              <Select dir={i18n.dir()} value={plan.plan_id ?? ""} onValueChange={(plan_id) => setPlan({ ...plan, plan_id })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {plans.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {["free", "pro", "enterprise"].includes(item.code) ? t(`superAdmin.planName.${item.code}`) : item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {selectedPlan && (
              <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/30 p-3 text-center text-sm">
                <div><div className="text-xs text-muted-foreground">{t("superAdmin.customerCap")}</div><bdi dir="ltr" className="font-semibold">{selectedPlan.customer_cap ?? "∞"}</bdi></div>
                <div><div className="text-xs text-muted-foreground">{t("superAdmin.staffCap")}</div><bdi dir="ltr" className="font-semibold">{selectedPlan.staff_cap ?? "∞"}</bdi></div>
                <div><div className="text-xs text-muted-foreground">{t("superAdmin.monthlyFee")}</div><bdi dir="ltr" className="font-semibold">{selectedPlan.monthly_fee.toLocaleString(i18n.language)}</bdi></div>
              </div>
            )}
            <Field label={t("billing.paidThrough")}>
              <Input
                type="date"
                dir="ltr"
                value={plan.paid_until ? plan.paid_until.slice(0, 10) : ""}
                disabled={!selectedPlan || selectedPlan.monthly_fee === 0}
                onChange={(e) => setPlan({
                  ...plan,
                  paid_until: e.target.value ? new Date(`${e.target.value}T23:59:59.000Z`).toISOString() : null,
                })}
              />
              <p className="text-xs text-muted-foreground">{t("superAdmin.paidUntilHint")}</p>
            </Field>
            <Field label={t("superAdmin.billingNotes")}>
              <Textarea rows={3} value={plan.billing_notes ?? ""}
                onChange={(e) => setPlan({ ...plan, billing_notes: e.target.value })} />
            </Field>
            <Button onClick={() => savePlan.mutate()} disabled={savePlan.isPending || !selectedPlan}>
              <Save className="h-4 w-4 me-1" /> {t("common.save")}
            </Button>

            <div className="rounded-lg border p-3 space-y-3">
              <div className="text-sm font-medium">{t("superAdmin.currentUsage")}</div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">{t("superAdmin.customers")}</div>
                {capBar(usage?.customers ?? 0, selectedPlan?.customer_cap ?? null)}
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">{t("superAdmin.staff")}</div>
                {capBar(usage?.staff ?? 0, selectedPlan?.staff_cap ?? null)}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="users" className="pt-4">
            {tenantId && <TenantUsersTab tenantId={tenantId} />}
          </TabsContent>



          <TabsContent value="activity" className="pt-4">
            {activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              <ul className="divide-y text-sm">
                {activity.map((a: any) => (
                  <li key={a.id} className="py-2">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium"><bdi dir="auto">{a.module}</bdi> · <bdi dir="auto">{a.action}</bdi></span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap"><bdi dir="ltr">{appDateTime(new Date(a.created_at), i18n.language)}</bdi></span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="danger" className="space-y-4 pt-4">
            <div className="rounded-lg border p-3 space-y-2">
              <div className="text-sm font-medium">{t("common.status")}</div>
              <div className="flex gap-2 flex-wrap">
                <Button size="sm" variant="outline"
                  onClick={() => setStatus.mutate("active")}>{t("superAdmin.approve")}</Button>
                <Button size="sm" variant="outline"
                  onClick={() => setStatus.mutate("suspended")}>{t("superAdmin.suspend")}</Button>
                <Button size="sm" variant="outline"
                  onClick={() => setStatus.mutate("pending")}>{t("superAdmin.pending")}</Button>
              </div>
            </div>

            <div className="rounded-lg border border-rose-300 p-3 space-y-2 bg-rose-50/50">
              <div className="text-sm font-medium text-rose-700">{t("superAdmin.dangerZone")}</div>
              <p className="text-xs text-muted-foreground">{t("superAdmin.deleteHint")}</p>
              <Label className="text-xs">{t("superAdmin.typeToConfirm", { name: tenant?.name ?? "" })}</Label>
              <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
              <Button
                variant="destructive"
                size="sm"
                disabled={!tenant || confirmText !== tenant.name || deleteTenant.isPending}
                onClick={() => deleteTenant.mutate()}
              >
                <Trash2 className="h-4 w-4 me-1" /> {t("superAdmin.deleteTenant")}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

function Kpi({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}
