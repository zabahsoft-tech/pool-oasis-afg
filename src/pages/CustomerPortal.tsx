import { appDate } from '@/lib/dates/calendar';
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MembershipBadge } from "@/components/MembershipBadge";
import { CustomerProfileForm } from "@/components/profile/CustomerProfileForm";
import { Pencil } from "lucide-react";

export default function CustomerPortal() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [editOpen, setEditOpen] = useState(false);



  const { data } = useQuery({
    queryKey: ["my-portal", user?.id],
    queryFn: async () => {
      const { data: customer } = await supabase
        .from("customers")
        .select("id, full_name, phone, member_code, tenant_id, status, signup_pending, tenants(name)")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (!customer) return { customer: null };

      const [inside, latestMem] = await Promise.all([
        supabase.from("visits").select("id, entry_time, pool_keys(key_code)").eq("customer_id", customer.id).is("exit_time", null).maybeSingle(),
        supabase.from("memberships").select("*, packages(name,color)").eq("customer_id", customer.id).eq("status", "active").order("expires_at", { ascending: true, nullsFirst: false }).limit(1).maybeSingle(),
      ]);

      return { customer, inside: inside.data, mem: latestMem.data };
    },
    enabled: !!user,
  });

  if (!data) return <p className="text-muted-foreground">{t("common.loading")}</p>;
  if (!data.customer) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-muted-foreground">
          {t("portal.noProfile")}
        </CardContent>
      </Card>
    );
  }

  const c: any = data.customer;
  const m: any = data.mem;

  return (
    <div className="space-y-4">
      {c.signup_pending && c.status !== "active" && (
        <div role="status" className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">{t("portal.pendingApproval")}</div>
      )}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg">{c.full_name}</CardTitle>
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm"><Pencil className="h-4 w-4 me-2" />Edit profile</Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader><DialogTitle>My profile</DialogTitle></DialogHeader>
                <CustomerProfileForm customerId={c.id} onSaved={() => setEditOpen(false)} />
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{t("customers.memberCode")}:</span>
            <span className="font-mono font-bold text-xl">{c.member_code}</span>
          </div>
          {c.phone && <div><span className="text-muted-foreground">{t("common.phone")}: </span>{c.phone}</div>}
          <div><span className="text-muted-foreground">{t("portal.pool")}: </span>{c.tenants?.name}</div>
        </CardContent>
      </Card>


      <Card>
        <CardHeader><CardTitle className="text-base">{t("portal.status")}</CardTitle></CardHeader>
        <CardContent>
          {data.inside ? (
            <div className="flex items-center justify-between">
              <Badge variant="default">{t("visits.currentInside")}</Badge>
              <div className="text-sm text-muted-foreground">
                {t("visits.entryTime")}: {new Date((data.inside as any).entry_time).toLocaleTimeString()} · {t("keys.code")}: {(data.inside as any).pool_keys?.key_code}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("portal.notInside")}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("memberships.current")}</CardTitle></CardHeader>
        <CardContent>
          {m ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="h-4 w-4 rounded" style={{ backgroundColor: m.packages?.color }} />
                <span className="font-medium">{m.packages?.name}</span>
                <span className="ms-auto rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{t("memberships.assignedToYou")}</span>
              </div>
              <MembershipBadge customerId={c.id} size="md" />
              <div className="text-sm">
                {m.entries_total != null && (
                  <>{m.entries_total - m.entries_used} / {m.entries_total} {t("memberships.entries")}</>
                )}
              </div>
              {m.expires_at && (
                <div className="text-xs text-muted-foreground">
                  {t("memberships.status.expired")}: {appDate(new Date(m.expires_at))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("memberships.noActive")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
