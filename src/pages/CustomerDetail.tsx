import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowRight, Plus, Pencil } from "lucide-react";
import { MembershipBadge } from "@/components/MembershipBadge";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";
import { CustomerProfileForm } from "@/components/profile/CustomerProfileForm";

export default function CustomerDetail() {
  const { id } = useParams();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);


  const { data } = useQuery({
    queryKey: ["customer", id],
    queryFn: async () => {
      const [customer, visits] = await Promise.all([
        supabase.from("customers").select("*").eq("id", id!).maybeSingle(),
        supabase
          .from("visits")
          .select("id, entry_time, exit_time, duration_minutes, pool_keys(key_code)")
          .eq("customer_id", id!)
          .order("entry_time", { ascending: false })
          .limit(50),
      ]);
      return { customer: customer.data, visits: visits.data ?? [] };
    },
    enabled: !!id,
  });

  const { data: memberships = [] } = useQuery({
    queryKey: ["customer-memberships", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("memberships")
        .select("id, starts_at, expires_at, entries_total, entries_used, price_paid, status, packages(name, color)")
        .eq("customer_id", id!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!id,
  });

  if (!data?.customer) {
    return <div className="text-muted-foreground">{t("common.loading")}</div>;
  }
  const c = data.customer;

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild>
        <Link to="/app/customers"><ArrowRight className="h-4 w-4 me-1 rtl:rotate-180" /> {t("common.back")}</Link>
      </Button>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle>{c.full_name}</CardTitle>
            <div className="flex items-center gap-2">
              <MembershipBadge customerId={c.id} size="md" />
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline"><Pencil className="h-4 w-4 me-2" />Edit</Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader><DialogTitle>Edit customer profile</DialogTitle></DialogHeader>
                  <CustomerProfileForm
                    customerId={c.id}
                    isAdminView
                    onSaved={() => { setEditOpen(false); qc.invalidateQueries({ queryKey: ["customer", id] }); }}
                  />
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <Info label={t("customers.memberCode")} value={c.member_code} />
          <Info label={t("customers.fatherName")} value={c.father_name} />
          <Info label={t("common.phone")} value={c.phone} />
          <Info label={t("customers.gender")} value={c.gender} />
          <Info label={t("customers.nationalId")} value={c.national_id} />
          <Info label="Emergency contact" value={(c as any).emergency_contact_name || c.emergency_contact} />
          <Info label="Emergency phone" value={(c as any).emergency_contact_phone} />
          <Info label="Address" value={[(c as any).address, (c as any).city, (c as any).postal_code].filter(Boolean).join(", ")} />
          <Info label="Swim level" value={(c as any).swim_level} />
          <Info label="Medical notes" value={(c as any).medical_notes} className="md:col-span-3" />
          <Info label={t("customers.notes")} value={c.notes} className="md:col-span-3" />
          <Info label="Admin notes" value={(c as any).admin_notes} className="md:col-span-3" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>

          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{t("memberships.history")}</CardTitle>
            <SellMembershipDialog
              customerId={c.id}
              trigger={<Button size="sm"><Plus className="h-4 w-4 me-2" />{t("memberships.sell")}</Button>}
            />
          </div>
        </CardHeader>
        <CardContent>
          {memberships.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {memberships.map((m: any) => (
                <li key={m.id} className="flex items-center justify-between py-2 text-sm gap-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: m.packages?.color ?? "#3b82f6" }} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{m.packages?.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(m.starts_at).toLocaleDateString()}
                        {m.expires_at && ` → ${new Date(m.expires_at).toLocaleDateString()}`}
                        {m.entries_total != null && ` · ${m.entries_total - m.entries_used}/${m.entries_total}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs">{m.price_paid} ؋</span>
                    <Badge variant={m.status === "active" ? "default" : "secondary"}>
                      {t(`memberships.status.${m.status}`)}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("visits.title")}</CardTitle></CardHeader>
        <CardContent>
          {data.visits.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {data.visits.map((v: any) => (
                <li key={v.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <div>{new Date(v.entry_time).toLocaleString()}</div>
                    <div className="text-xs text-muted-foreground">
                      {t("keys.code")}: {v.pool_keys?.key_code ?? "—"}
                    </div>
                  </div>
                  <div className="text-end">
                    {v.exit_time ? (
                      <>
                        <div className="text-xs text-muted-foreground">{new Date(v.exit_time).toLocaleTimeString()}</div>
                        <div className="text-xs">{v.duration_minutes} {t("common.minutes")}</div>
                      </>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-blue-500/10 text-blue-600 px-2 py-0.5 text-xs font-medium">
                        {t("visits.currentInside")}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value, className }: { label: string; value?: string | null; className?: string }) {
  return (
    <div className={className}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value || "—"}</div>
    </div>
  );
}
