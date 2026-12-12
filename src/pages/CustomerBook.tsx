import { localizedError } from "@/lib/feedback";
import { appDateTime } from '@/lib/dates/calendar';
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users } from "lucide-react";
import { toast } from "sonner";

export default function CustomerBook() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const { data: slots = [] } = useQuery({
    queryKey: ["available-slots"],
    queryFn: async () => {
      const now = new Date().toISOString();
      const { data } = await (supabase as any).from("session_slots")
        .select("*, reservations(id, status)")
        .gte("starts_at", now)
        .eq("status", "scheduled")
        .order("starts_at")
        .limit(30);
      return data ?? [];
    },
  });

  const { data: myRes = [] } = useQuery({
    queryKey: ["my-reservations"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("reservations")
        .select("*, session_slots(*)")
        .in("status", ["reserved", "checked_in"])
        .order("created_at", { ascending: false });
      return (data ?? []).filter((r: any) => r.session_slots && new Date(r.session_slots.ends_at) >= new Date());
    },
  });

  const book = useMutation({
    mutationFn: async (slotId: string) => {
      const { error } = await (supabase.rpc as any)("book_slot", { _slot_id: slotId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("portal.booked"));
      qc.invalidateQueries({ queryKey: ["my-reservations"] });
      qc.invalidateQueries({ queryKey: ["available-slots"] });
    },
    onError: (e: unknown) => toast.error(localizedError(e)),
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.rpc as any)("cancel_reservation", { _id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("portal.cancelled"));
      qc.invalidateQueries({ queryKey: ["my-reservations"] });
      qc.invalidateQueries({ queryKey: ["available-slots"] });
    },
    onError: (e: unknown) => toast.error(localizedError(e)),
  });

  const reservedIds = new Set(myRes.map((r: any) => r.session_slot_id));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("portal.book")}</h1>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("portal.myReservations")}</CardTitle></CardHeader>
        <CardContent>
          {myRes.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {myRes.map((r: any) => (
                <li key={r.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium">{r.session_slots.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {appDateTime(new Date(r.session_slots.starts_at))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={r.status === "checked_in" ? "default" : "outline"}>
                      {t(`reservation.${r.status}`)}
                    </Badge>
                    {r.status === "reserved" && (
                      <Button size="sm" variant="outline" onClick={() => cancel.mutate(r.id)}>
                        {t("common.cancel")}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("portal.upcomingSlots")}</CardTitle></CardHeader>
        <CardContent>
          {slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {slots.map((s: any) => {
                const taken = (s.reservations ?? []).filter((r: any) => r.status === "reserved" || r.status === "checked_in").length;
                const isFull = taken >= s.capacity;
                const alreadyBooked = reservedIds.has(s.id);
                return (
                  <li key={s.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                    <div>
                      <div className="font-medium">{s.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {appDateTime(new Date(s.starts_at))} · <Users className="inline h-3 w-3" /> {taken}/{s.capacity}
                      </div>
                    </div>
                    <Button size="sm"
                      disabled={isFull || alreadyBooked || book.isPending}
                      onClick={() => book.mutate(s.id)}>
                      {alreadyBooked ? t("portal.booked") : isFull ? t("portal.full") : t("portal.book")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
