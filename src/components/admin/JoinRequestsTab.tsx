import { appDateTime } from '@/lib/dates/calendar';
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListSkeleton } from "@/components/skeletons/Skeletons";

export function useJoinRequests() {
  return useQuery({
    queryKey: ["join-requests"],
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("list_join_requests");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
}

export function JoinRequestsTab() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { data, isLoading } = useJoinRequests();
  const { data: tenants = [] } = useQuery({
    queryKey: ["all-tenants-min"],
    queryFn: async () => (await supabase.from("tenants").select("id,name").order("name")).data ?? [],
  });
  const [choice, setChoice] = useState<Record<string, { tenant?: string; role: string; reason: string }>>({});
  const get = (id: string, r: any) => choice[id] ?? { tenant: r.requested_tenant_id ?? undefined, role: "receptionist", reason: "" };
  const upd = (id: string, r: any, patch: any) => setChoice({ ...choice, [id]: { ...get(id, r), ...patch } });
  const done = () => { qc.invalidateQueries({ queryKey: ["join-requests"] }); };

  const approve = async (r: any) => {
    const c = get(r.id, r);
    if (!c.tenant) return toast.error(t("joinReq.pickPool"));
    const { error } = await (supabase.rpc as any)("approve_join_request", { _id: r.id, _tenant_id: c.tenant, _role: c.role });
    if (error) return toast.error(error.message);
    toast.success(t("joinReq.approved")); done();
  };
  const decline = async (r: any) => {
    const { error } = await (supabase.rpc as any)("decline_join_request", { _id: r.id, _reason: get(r.id, r).reason });
    if (error) return toast.error(error.message);
    toast.success(t("joinReq.declinedMsg")); done();
  };

  if (isLoading) return <ListSkeleton />;
  if (!data?.length) return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">{t("joinReq.empty")}</CardContent></Card>;
  return (
    <div className="space-y-3">
      {data.map((r) => {
        const c = get(r.id, r);
        return (
          <Card key={r.id}><CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <div className="font-medium">{r.full_name || r.email}</div>
                <div className="text-xs text-muted-foreground"><bdi dir="ltr">{r.email}</bdi> · <bdi dir="ltr">{appDateTime(new Date(r.created_at), i18n.language)}</bdi></div>
              </div>
              <div className="text-sm">{t("joinReq.wants")}: <b>{r.requested_tenant_name ?? r.requested_name ?? "—"}</b></div>
            </div>
            {r.note && <p className="text-sm rounded-md bg-muted/50 p-2">{r.note}</p>}
            <div className="grid gap-2 md:grid-cols-[1fr_160px_auto]">
              <Select dir={i18n.dir()} value={c.tenant} onValueChange={(v) => upd(r.id, r, { tenant: v })}>
                <SelectTrigger><SelectValue placeholder={t("joinReq.pickPool")} /></SelectTrigger>
                <SelectContent>{tenants.map((tn: any) => <SelectItem key={tn.id} value={tn.id}>{tn.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select dir={i18n.dir()} value={c.role} onValueChange={(v) => upd(r.id, r, { role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"].map((ro) => <SelectItem key={ro} value={ro}>{t(`joinReq.roles.${ro}`)}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button onClick={() => approve(r)}>{t("joinReq.assign")}</Button>
            </div>
            <div className="flex gap-2">
              <Input value={c.reason} onChange={(e) => upd(r.id, r, { reason: e.target.value })} placeholder={t("joinReq.reason")} />
              <Button variant="outline" onClick={() => decline(r)}>{t("joinReq.decline")}</Button>
            </div>
          </CardContent></Card>
        );
      })}
    </div>
  );
}
