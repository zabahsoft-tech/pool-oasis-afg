import { appDate, appDateTime } from '@/lib/dates/calendar';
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
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, ChevronLeft, ChevronRight, Users, X, Trash2 } from "lucide-react";
import { localizedError } from "@/lib/feedback";
import { activeBookings, isSlotFull } from "@/lib/sessions/capacity";
import { toast } from "sonner";

function startOfWeek(d: Date) {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  out.setDate(out.getDate() - out.getDay());
  return out;
}

export default function Sessions() {
  const { t } = useTranslation();
  const { tenant, roles, user } = useAuth();
  const canWrite = roles.includes("tenant_admin") || roles.includes("receptionist");
  const canDelete = roles.includes("tenant_admin");
  const qc = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "Pool session",
    starts_at: new Date().toISOString().slice(0, 16),
    duration: "60",
    capacity: 20,
    gender_restriction: "any",
    color: "#0ea5e9",
    notes: "",
  });

  const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);

  const { data: slots = [] } = useQuery({
    queryKey: ["slots", tenant?.id, weekStart.toISOString()],
    queryFn: async () => {
      const { data } = await (supabase as any).from("session_slots")
        .select("*, reservations(id, status)")
        .gte("starts_at", weekStart.toISOString())
        .lt("starts_at", weekEnd.toISOString())
        .order("starts_at");
      return data ?? [];
    },
    enabled: !!tenant,
  });

  const selected = slots.find((s: any) => s.id === selectedId) ?? null;

  const { data: reservations = [] } = useQuery({
    queryKey: ["reservations-slot", selected?.id],
    queryFn: async () => {
      if (!selected) return [];
      const { data } = await (supabase as any).from("reservations")
        .select("*, customers(full_name, member_code, phone)")
        .eq("session_slot_id", selected.id)
        .order("created_at");
      return data ?? [];
    },
    enabled: !!selected,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ["customers-light"],
    queryFn: async () => {
      const { data } = await supabase.from("customers").select("id, full_name, member_code")
        .eq("status", "active").order("full_name").limit(200);
      return data ?? [];
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      const starts = new Date(form.starts_at);
      const ends = new Date(starts.getTime() + Number(form.duration) * 60000);
      const { error } = await (supabase as any).from("session_slots").insert({
        tenant_id: tenant.id,
        name: form.name,
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
        capacity: form.capacity,
        gender_restriction: form.gender_restriction,
        color: form.color,
        notes: form.notes || null,
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("common.save"));
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["slots"] });
    },
    onError: (e: unknown) => toast.error(localizedError(e)),
  });

  const addReservation = useMutation({
    mutationFn: async (customer_id: string) => {
      if (!selected || !tenant) return;
      const { error } = await (supabase as any).from("reservations").insert({
        tenant_id: tenant.id,
        session_slot_id: selected.id,
        customer_id,
        source: "staff",
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservations-slot"] });
      qc.invalidateQueries({ queryKey: ["slots"] });
    },
    onError: (e: unknown) => toast.error(localizedError(e)),
  });

  const setResStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await (supabase as any).from("reservations").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reservations-slot"] });
      qc.invalidateQueries({ queryKey: ["slots"] });
    },
    onError: (e: unknown) => toast.error(localizedError(e)),
  });

  const removeSlot = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await (supabase as any).from("session_slots").delete().eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("session_delete_failed");
    },
    onSuccess: () => {
      toast.success(t("sessions.deleted"));
      setDeleteOpen(false);
      setSelectedId(null);
      qc.invalidateQueries({ queryKey: ["slots"] });
    },
    onError: (e: unknown) => toast.error(localizedError(e)),
  });

  const days = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * 86400000));
  const slotsByDay: Record<string, any[]> = {};
  slots.forEach((s: any) => {
    const k = new Date(s.starts_at).toDateString();
    (slotsByDay[k] = slotsByDay[k] || []).push(s);
  });

  const reservedCount = activeBookings(reservations);
  const full = !!selected && isSlotFull(selected.capacity, reservations);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("sessions.title")}</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setWeekStart(new Date(weekStart.getTime() - 7 * 86400000))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium px-2">
            {appDate(weekStart)} – {appDate(new Date(weekEnd.getTime() - 86400000))}
          </span>
          <Button variant="outline" size="icon" onClick={() => setWeekStart(new Date(weekStart.getTime() + 7 * 86400000))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {canWrite && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4 me-2" />{t("sessions.new")}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t("sessions.new")}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t("common.name")}</Label>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>{t("sessions.startsAt")}</Label>
                      <Input type="datetime-local" value={form.starts_at}
                        onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t("sessions.duration")}</Label>
                      <Select value={form.duration} onValueChange={(v) => setForm({ ...form, duration: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="60">60 {t("common.minutes")}</SelectItem>
                          <SelectItem value="90">90 {t("common.minutes")}</SelectItem>
                          <SelectItem value="120">120 {t("common.minutes")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("sessions.capacity")}</Label>
                      <Input type="number" min={1} step={1} value={form.capacity}
                        onChange={(e) => setForm({ ...form, capacity: Math.max(1, Math.floor(Number(e.target.value)) || 1) })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t("sessions.gender")}</Label>
                      <Select value={form.gender_restriction} onValueChange={(v) => setForm({ ...form, gender_restriction: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="any">{t("sessions.any")}</SelectItem>
                          <SelectItem value="male">{t("customers.male")}</SelectItem>
                          <SelectItem value="female">{t("customers.female")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t("packages.color")}</Label>
                      <Input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                  <Button onClick={() => create.mutate()} disabled={create.isPending}>{t("common.save")}</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2">
        {days.map((d) => {
          const items = slotsByDay[d.toDateString()] ?? [];
          return (
            <Card key={d.toDateString()}>
              <CardContent className="p-2 space-y-1 min-h-32">
                <div className="text-xs font-semibold mb-1">
                  {appDate(d, undefined, { weekday: "short", day: "numeric" })}
                </div>
                {items.length === 0 && <div className="text-[10px] text-muted-foreground">—</div>}
                {items.map((s: any) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedId(s.id)}
                    className="w-full text-start text-[11px] rounded px-2 py-1 border hover:opacity-80"
                    style={{ borderColor: s.color || "#0ea5e9", background: (s.color || "#0ea5e9") + "20" }}
                  >
                    <div className="font-medium truncate">{s.name}</div>
                    <div>{new Date(s.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                    <div className="text-muted-foreground"><bdi dir="ltr">{activeBookings(s.reservations ?? [])} / {s.capacity}</bdi></div>
                  </button>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {selected && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span>{selected.name} — {appDateTime(new Date(selected.starts_at))}</span>
              <span className="flex items-center gap-1">
                {canDelete && (
                  <AlertDialog open={deleteOpen} onOpenChange={(o) => { if (!removeSlot.isPending) setDeleteOpen(o); }}>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-destructive">
                        <Trash2 className="h-4 w-4 me-1" />{t("sessions.delete")}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("sessions.deleteTitle")}</AlertDialogTitle>
                        <AlertDialogDescription>
                          {t("sessions.deleteDesc", { name: selected.name, count: reservations.length })}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel disabled={removeSlot.isPending}>{t("common.cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          disabled={removeSlot.isPending}
                          onClick={(e) => { e.preventDefault(); removeSlot.mutate(selected.id); }}
                        >
                          {t("sessions.delete")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
                <Button variant="ghost" size="icon" onClick={() => setSelectedId(null)}><X className="h-4 w-4" /></Button>
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
              <Badge variant="outline">
                <Users className="h-3 w-3 me-1" />
                <bdi dir="ltr">{reservedCount} / {selected.capacity}</bdi>
              </Badge>
              {full && <Badge variant="destructive">{t("sessions.full")}</Badge>}
              <Badge variant="secondary">{t(`sessions.gender_${selected.gender_restriction}`)}</Badge>
            </div>

            {canWrite && (
              <div className="flex items-center gap-2">
                <Select value="" disabled={full || addReservation.isPending} onValueChange={(v) => addReservation.mutate(v)}>
                  <SelectTrigger className="max-w-sm"><SelectValue placeholder={full ? t("sessions.fullHint") : t("sessions.addCustomer")} /></SelectTrigger>
                  <SelectContent>
                    {customers
                      .filter((c: any) => !reservations.find((r: any) => r.customer_id === c.id))
                      .map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>{c.full_name} · {c.member_code}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <ul className="divide-y">
              {reservations.length === 0 && <li className="py-2 text-sm text-muted-foreground">—</li>}
              {reservations.map((r: any) => (
                <li key={r.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium">{r.customers?.full_name}</div>
                    <div className="text-xs text-muted-foreground">{r.customers?.member_code}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={
                      r.status === "checked_in" ? "default" :
                      r.status === "cancelled" ? "secondary" :
                      r.status === "no_show" ? "destructive" : "outline"
                    }>{t(`reservation.${r.status}`)}</Badge>
                    {canWrite && r.status === "reserved" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => setResStatus.mutate({ id: r.id, status: "no_show" })}>
                          {t("reservation.no_show")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setResStatus.mutate({ id: r.id, status: "cancelled" })}>
                          {t("common.cancel")}
                        </Button>
                      </>
                    )}
                    {canWrite && (r.status === "cancelled" || r.status === "no_show") && (
                      <Button size="sm" variant="outline" disabled={full || setResStatus.isPending}
                        onClick={() => setResStatus.mutate({ id: r.id, status: "reserved" })}>
                        {t("sessions.restore")}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
