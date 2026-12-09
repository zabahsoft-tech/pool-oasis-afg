import { appDateTime, appDate } from '@/lib/dates/calendar';
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pin, Trash2 } from "lucide-react";

const empty = {
  id: "",
  title: "",
  body: "",
  audience: "all" as "staff" | "customers" | "all",
  pinned: false,
  expires_at: "",
};

export default function Announcements() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const { data: rows = [] } = useQuery({
    queryKey: ["ann-admin"],
    queryFn: async () => {
      const { data } = await supabase
        .from("announcements")
        .select("*")
        .order("pinned", { ascending: false })
        .order("published_at", { ascending: false });
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload: any = {
        title: form.title,
        body: form.body || null,
        audience: form.audience,
        pinned: form.pinned,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      };
      if (form.id) {
        const { error } = await supabase.from("announcements").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
        payload.tenant_id = tenantId;
        payload.author_id = user?.id;
        const { error } = await supabase.from("announcements").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      setOpen(false);
      setForm(empty);
      qc.invalidateQueries({ queryKey: ["ann-admin"] });
      qc.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("announcements").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.delete"));
      qc.invalidateQueries({ queryKey: ["ann-admin"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("announcements.title")}</h1>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setForm(empty); }}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 me-2" />{t("announcements.new")}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{form.id ? t("common.edit") : t("announcements.new")}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1"><Label>{t("announcements.titleField")}</Label>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("announcements.body")}</Label>
                <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label>{t("announcements.audience")}</Label>
                  <Select value={form.audience} onValueChange={(v: any) => setForm({ ...form, audience: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("announcements.aud.all")}</SelectItem>
                      <SelectItem value="staff">{t("announcements.aud.staff")}</SelectItem>
                      <SelectItem value="customers">{t("announcements.aud.customers")}</SelectItem>
                    </SelectContent>
                  </Select></div>
                <div className="space-y-1"><Label>{t("announcements.expires")}</Label>
                  <Input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} /></div>
              </div>
              <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                <Label>{t("announcements.pin")}</Label>
                <Switch checked={form.pinned} onCheckedChange={(v) => setForm({ ...form, pinned: v })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={() => save.mutate()} disabled={!form.title || save.isPending}>{t("common.save")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {rows.map((a: any) => (
                <li key={a.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium flex items-center gap-2">
                      {a.pinned && <Pin className="h-3 w-3 text-amber-600" />}
                      {a.title}
                      <Badge variant="outline">{t(`announcements.aud.${a.audience}`)}</Badge>
                    </div>
                    {a.body && <div className="text-sm text-muted-foreground whitespace-pre-wrap mt-1">{a.body}</div>}
                    <div className="text-xs text-muted-foreground mt-1">
                      {appDateTime(new Date(a.published_at))}
                      {a.expires_at && ` · ${t("announcements.expires")}: ${appDate(new Date(a.expires_at))}`}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => del.mutate(a.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
