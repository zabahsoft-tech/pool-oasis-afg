import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ListSkeleton } from "@/components/skeletons/Skeletons";

const emptyForm = {
  id: "",
  name: "",
  type: "single" as "single" | "multi_entry" | "time_based",
  entries_included: "" as string | number,
  duration_days: "" as string | number,
  price: 0,
  discount_percent: 0,
  color: "#3b82f6",
  active: true,
};

export default function Packages() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { canManageAccounting } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [archiveTarget, setArchiveTarget] = useState<any>(null);

  const { data: packages = [], isLoading } = useQuery({
    queryKey: ["packages"],
    queryFn: async () => {
      const { data, error } = await supabase.from("packages").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!canManageAccounting) throw new Error(t("staffPage.paymentDenied"));
      const payload: any = {
        name: form.name,
        type: form.type,
        entries_included: form.entries_included === "" ? null : Number(form.entries_included),
        duration_days: form.duration_days === "" ? null : Number(form.duration_days),
        price: Number(form.price) || 0,
        discount_percent: Number(form.discount_percent) || 0,
        color: form.color,
        active: form.active,
      };
      if (form.id) {
        const { error } = await supabase.from("packages").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
        if (!tenantId) throw new Error("No tenant");
        payload.tenant_id = tenantId;
        const { error } = await supabase.from("packages").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      setOpen(false);
      setForm(emptyForm);
      qc.invalidateQueries({ queryKey: ["packages"] });
      qc.invalidateQueries({ queryKey: ["packages-active"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const archive = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await (supabase.rpc as any)("archive_package", { _package_id: id });
      if (error) throw error;
      return data as { memberships: number };
    },
    onSuccess: (result) => {
      toast.success(t("packages.retired", { count: result?.memberships ?? 0 }));
      setArchiveTarget(null);
      for (const key of ["packages", "packages-active", "pos-packages", "tab-packages", "customer-active-packages"]) {
        qc.invalidateQueries({ queryKey: [key] });
      }
    },
    onError: (e: any) => toast.error(t(`packages.errors.${e.message}`, { defaultValue: e.message })),
  });

  const startEdit = (p: any) => {
    setForm({
      id: p.id,
      name: p.name,
      type: p.type,
      entries_included: p.entries_included ?? "",
      duration_days: p.duration_days ?? "",
      price: p.price,
      discount_percent: p.discount_percent,
      color: p.color,
      active: p.active,
    });
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("packages.title")}</h1>
        {canManageAccounting && <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setForm(emptyForm); }}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 me-2" />{t("packages.new")}</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{form.id ? t("common.edit") : t("packages.new")}</DialogTitle></DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1 md:col-span-2"><Label>{t("common.name")}</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("packages.type")}</Label>
                <Select value={form.type} onValueChange={(v: any) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single">{t("packages.single")}</SelectItem>
                    <SelectItem value="multi_entry">{t("packages.multiEntry")}</SelectItem>
                    <SelectItem value="time_based">{t("packages.timeBased")}</SelectItem>
                  </SelectContent>
                </Select></div>
              <div className="space-y-1"><Label>{t("packages.price")} (؋)</Label>
                <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></div>
              <div className="space-y-1"><Label>{t("packages.entriesIncluded")}</Label>
                <Input type="number" value={form.entries_included} onChange={(e) => setForm({ ...form, entries_included: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("packages.durationDays")}</Label>
                <Input type="number" value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("packages.discount")} (%)</Label>
                <Input type="number" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: Number(e.target.value) })} /></div>
              <div className="space-y-1"><Label>{t("packages.color")}</Label>
                <Input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-10 p-1" /></div>
              <div className="flex items-center justify-between md:col-span-2 rounded-lg border px-3 py-2">
                <Label>{t("packages.active")}</Label>
                <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={() => save.mutate()} disabled={!form.name || save.isPending}>{t("common.save")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <ListSkeleton rows={5} />
          ) : packages.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {packages.map((p: any) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-lg" style={{ backgroundColor: p.color }} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {t(`packages.${p.type === "multi_entry" ? "multiEntry" : p.type === "time_based" ? "timeBased" : "single"}`)}
                        {p.entries_included != null && ` · ${p.entries_included} ${t("memberships.entries")}`}
                        {p.duration_days != null && ` · ${p.duration_days} ${t("memberships.days")}`}
                        {p.discount_percent > 0 && ` · −${p.discount_percent}%`}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <bdi dir="ltr" className="font-semibold">{p.price.toLocaleString()} ؋</bdi>
                    <Badge variant={p.active ? "default" : "secondary"}>
                      {p.active ? t("packages.active") : t("packages.archived")}
                    </Badge>
                    {canManageAccounting && <Button variant="ghost" size="icon" aria-label={t("common.edit")} onClick={() => startEdit(p)}>
                      <Pencil className="h-4 w-4" />
                    </Button>}
                    {canManageAccounting && p.active && <Button variant="ghost" size="icon" className="text-destructive" aria-label={t("packages.delete")} onClick={() => setArchiveTarget(p)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!archiveTarget} onOpenChange={(value) => { if (!value && !archive.isPending) setArchiveTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("packages.deleteTitle", { name: archiveTarget?.name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("packages.deleteAssignedHint")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={archive.isPending}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={archive.isPending} onClick={(event) => { event.preventDefault(); archive.mutate(archiveTarget.id); }}>
              <Trash2 className="h-4 w-4 me-2" />{t("packages.confirmRetire")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
