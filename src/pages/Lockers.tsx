import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

const ZONES = ["male", "female", "family", "other"] as const;
const STATUSES = ["available", "assigned", "maintenance", "out_of_order"] as const;
const TONE: Record<string, string> = {
  available: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30",
  assigned: "bg-amber-500/10 text-amber-600 border-amber-500/30",
  maintenance: "bg-slate-500/10 text-slate-600 border-slate-500/30",
  out_of_order: "bg-rose-500/10 text-rose-600 border-rose-500/30",
};

export default function Lockers() {
  const { t } = useTranslation();
  const { tenant, roles } = useAuth();
  const qc = useQueryClient();
  const canWrite = roles.includes("tenant_admin");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: "", zone: "other", notes: "" });

  const { data: lockers = [] } = useQuery({
    queryKey: ["lockers", tenant?.id],
    queryFn: async () => {
      const { data } = await (supabase as any).from("lockers").select("*").order("code");
      return data ?? [];
    },
    enabled: !!tenant,
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      const { error } = await (supabase as any).from("lockers").insert({
        tenant_id: tenant.id,
        code: form.code,
        zone: form.zone,
        notes: form.notes || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      setOpen(false);
      setForm({ code: "", zone: "other", notes: "" });
      qc.invalidateQueries({ queryKey: ["lockers"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await (supabase as any).from("lockers").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lockers"] }),
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("lockers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lockers"] }),
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("lockers.title")}</h1>
        {canWrite && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 me-2" />{t("lockers.new")}</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("lockers.new")}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>{t("lockers.code")}</Label>
                  <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>{t("lockers.zone")}</Label>
                  <Select value={form.zone} onValueChange={(v) => setForm({ ...form, zone: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ZONES.map((z) => <SelectItem key={z} value={z}>{t(`lockers.zone_${z}`)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("common.name")}</Label>
                  <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                <Button onClick={() => create.mutate()} disabled={!form.code || create.isPending}>{t("common.save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("lockers.grid")}</CardTitle></CardHeader>
        <CardContent>
          {lockers.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 gap-2">
              {lockers.map((l: any) => (
                <div key={l.id} className={`border rounded-lg p-2 text-center ${TONE[l.status]}`}>
                  <div className="text-sm font-bold">{l.code}</div>
                  <div className="text-[10px]">{t(`lockers.zone_${l.zone}`)}</div>
                  <div className="text-[10px] mt-1">{t(`lockers.status_${l.status}`)}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("common.all")}</CardTitle></CardHeader>
        <CardContent>
          <ul className="divide-y">
            {lockers.map((l: any) => (
              <li key={l.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{l.code}</span>
                  <span className="text-xs text-muted-foreground ms-2">{t(`lockers.zone_${l.zone}`)}</span>
                </div>
                {canWrite ? (
                  <Select value={l.status} onValueChange={(v) => updateStatus.mutate({ id: l.id, status: v })}>
                    <SelectTrigger className="w-40 h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => <SelectItem key={s} value={s}>{t(`lockers.status_${s}`)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge variant="outline">{t(`lockers.status_${l.status}`)}</Badge>
                )}
                {canWrite && (
                  <Button variant="ghost" size="icon" onClick={() => del.mutate(l.id)}>
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
