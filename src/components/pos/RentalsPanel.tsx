import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ListSkeleton } from "@/components/skeletons/Skeletons";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Pencil, LifeBuoy, Undo2, KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { localizedError } from "@/lib/feedback";
import { rentalAvailable, rentalDeletable, rentalInventoryValid, rentalQuantityValid } from "@/lib/pos/rentals";

type RentalItem = { id: string; name: string; total_qty: number; used_qty: number; price: number; active: boolean };
const empty = { id: "", name: "", total_qty: 1, used_qty: 0, price: 0, active: true };

export function RentalsPanel({ visitId, search, onIssued }: { visitId: string | null; search: string; onIssued: () => Promise<void> }) {
  const { t } = useTranslation();
  const { tenant, canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<RentalItem | null>(null);
  const [qty, setQty] = useState(1);
  const [deleting, setDeleting] = useState<RentalItem | null>(null);
  const catalog = useQuery({
    queryKey: ["rental-items", tenant?.id], enabled: !!tenant?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("rental_items").select("*").eq("tenant_id", tenant?.id ?? "").is("deleted_at", null).order("name");
      if (error) throw error;
      return data;
    }, refetchInterval: 15000,
  });
  const rentals = useQuery({
    queryKey: ["equipment-rentals", visitId], enabled: !!visitId,
    queryFn: async () => {
      const { data, error } = await supabase.from("equipment_rentals").select("*, rental_items(name)").eq("visit_id", visitId ?? "").order("created_at");
      if (error) throw error;
      return data;
    }, refetchInterval: 15000,
  });
  useEffect(() => {
    if (!tenant?.id) return;
    const channel = supabase.channel(`rentals-${tenant.id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rental_items", filter: `tenant_id=eq.${tenant.id}` }, () => { void qc.invalidateQueries({ queryKey: ["rental-items"] }); })
      .on("postgres_changes", { event: "*", schema: "public", table: "equipment_rentals", filter: `tenant_id=eq.${tenant.id}` }, () => { void qc.invalidateQueries({ queryKey: ["equipment-rentals"] }); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [tenant?.id, qc]);
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["rental-items"] }), qc.invalidateQueries({ queryKey: ["equipment-rentals"] }), qc.invalidateQueries({ queryKey: ["pending-pay-later"] }), qc.invalidateQueries({ queryKey: ["payments"] })]);
  };
  const save = useMutation({
    mutationFn: async () => {
      if (!rentalInventoryValid(form.name, form.total_qty, form.used_qty, form.price)) throw new Error("invalid_rental_inventory");
      const { error } = await (supabase.rpc as any)("save_rental_item", { _id: form.id || null, _name: form.name.trim(), _total_qty: form.total_qty, _price: form.price, _active: form.active });
      if (error) throw error;
    },
    onSuccess: async () => { setEditing(false); toast.success(t("rentals.saved")); await refresh(); },
    onError: e => toast.error(localizedError(e)),
  });
  const issue = useMutation({
    mutationFn: async () => {
      if (!visitId || !selected) throw new Error("rental_open_key_required");
      if (!rentalQuantityValid(qty, selected.total_qty, selected.used_qty)) throw new Error("rental_insufficient_quantity");
      const { error } = await supabase.rpc("issue_equipment_rental", { _visit_id: visitId, _item_id: selected.id, _qty: qty });
      if (error) throw error;
    },
    onSuccess: async () => { setSelected(null); toast.success(t("rentals.issued")); await refresh(); await onIssued(); },
    onError: async e => { toast.error(localizedError(e)); await refresh(); },
  });
  const remove = useMutation({
    mutationFn: async (item: RentalItem) => {
      if (!rentalDeletable(item.used_qty)) throw new Error("rental_item_in_use");
      const { error } = await (supabase.rpc as any)("delete_rental_item", { _id: item.id });
      if (error) throw error;
    },
    onSuccess: async () => { setDeleting(null); toast.success(t("rentals.deleted")); await refresh(); },
    onError: async e => { toast.error(localizedError(e)); await refresh(); },
  });
  const returnRental = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc("return_equipment_rental", { _rental_id: id }); if (error) throw error; },
    onSuccess: async () => { toast.success(t("rentals.returnSuccess")); await refresh(); },
    onError: e => toast.error(localizedError(e)),
  });
  const currentSelected = catalog.data?.find(item => item.id === selected?.id) ?? selected;
  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-3 flex-wrap">
      {!visitId && <p className="text-sm text-muted-foreground">{t("rentals.choose")}</p>}
      {canManageAccounting && <Button size="sm" variant="outline" onClick={() => { setForm(empty); setEditing(true); }}><Plus className="h-4 w-4 me-2" />{t("rentals.add")}</Button>}
    </div>
    {catalog.isLoading ? <ListSkeleton rows={3} /> : catalog.isError ? <p className="text-destructive">{localizedError(catalog.error)}</p> : <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {(catalog.data ?? []).filter(item => item.name.toLowerCase().includes(search.toLowerCase())).map(item => <div key={item.id} className="rounded-lg border bg-card p-4 space-y-3">
        <div className="flex items-start justify-between gap-2"><div className="flex items-center gap-2 min-w-0"><LifeBuoy className="h-5 w-5 shrink-0 text-primary" /><bdi className="font-semibold break-words">{item.name}</bdi></div>
          {canManageAccounting && <div className="flex shrink-0"><Button size="icon" variant="ghost" aria-label={`${t("rentals.edit")}: ${item.name}`} title={t("rentals.edit")} onClick={() => { setForm(item); setEditing(true); }}><Pencil className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" className="text-destructive" aria-label={`${t("rentals.delete")}: ${item.name}`} title={t("rentals.delete")} onClick={() => setDeleting(item)}><Trash2 className="h-4 w-4" /></Button></div>}
        </div>
        <dl className="grid grid-cols-3 gap-2 text-sm">{[["total", item.total_qty], ["used", item.used_qty], ["available", rentalAvailable(item.total_qty, item.used_qty)]].map(([key, value]) => <div key={key}><dt className="text-xs text-muted-foreground">{t(`rentals.${key}`)}</dt><dd className="font-semibold tabular-nums"><bdi>{value}</bdi></dd></div>)}</dl>
        <div className="flex items-center justify-between gap-2 flex-wrap"><bdi className="text-primary font-semibold">{item.price} ؋</bdi><Button size="sm" disabled={!canManageAccounting || !visitId || !item.active || rentalAvailable(item.total_qty,item.used_qty)<1} onClick={() => { setSelected(item); setQty(1); }}><KeyRound className="h-4 w-4 me-2" />{t("rentals.issue")}</Button></div>
      </div>)}
      {catalog.data?.length === 0 && <p className="text-muted-foreground col-span-full py-6 text-center">{t("rentals.empty")}</p>}
    </div>}
    {!!visitId && !!rentals.data?.length && <section className="border-t pt-4 space-y-2"><h3 className="font-semibold">{t("rentals.current")}</h3>{rentals.data.map(rental => <div key={rental.id} className="flex items-center justify-between flex-wrap gap-2 border-b py-2 text-sm"><bdi>{rental.rental_items?.name} × {rental.qty}</bdi>{rental.returned_at ? <Badge variant="secondary">{t("rentals.returned")}</Badge> : <Button size="sm" variant="outline" disabled={!canManageAccounting || returnRental.isPending} onClick={() => returnRental.mutate(rental.id)}><Undo2 className="h-4 w-4 me-2" />{t("rentals.return")}</Button>}</div>)}</section>}
    <Dialog open={editing} onOpenChange={setEditing}><DialogContent><DialogHeader><DialogTitle>{t(form.id ? "rentals.edit" : "rentals.add")}</DialogTitle></DialogHeader>
      <div className="space-y-3"><Label htmlFor="rental-name">{t("rentals.name")}</Label><Input id="rental-name" dir="auto" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <Label htmlFor="rental-total">{t("rentals.total")}</Label><Input id="rental-total" type="number" min={form.used_qty} step="1" value={Number.isFinite(form.total_qty) ? form.total_qty : ""} onChange={e => setForm({ ...form, total_qty: e.target.value === "" ? NaN : Number(e.target.value) })} />
        <Label htmlFor="rental-price">{t("rentals.price")} (؋)</Label><Input id="rental-price" type="number" min="0" step="1" value={Number.isFinite(form.price) ? form.price : ""} onChange={e => setForm({ ...form, price: e.target.value === "" ? NaN : Number(e.target.value) })} />
        <div className="flex justify-between items-center gap-3"><Label htmlFor="rental-active">{t("rentals.active")}</Label><Switch id="rental-active" checked={form.active} onCheckedChange={active => setForm({ ...form, active })} /></div>
      </div><DialogFooter><Button variant="outline" onClick={() => setEditing(false)}>{t("common.cancel")}</Button><Button disabled={save.isPending || !rentalInventoryValid(form.name,form.total_qty,form.used_qty,form.price)} onClick={() => save.mutate()}>{t("common.save")}</Button></DialogFooter>
    </DialogContent></Dialog>
    <AlertDialog open={!!deleting} onOpenChange={open => { if (!open && !remove.isPending) setDeleting(null); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>{t("rentals.deleteTitle")}</AlertDialogTitle>
        <AlertDialogDescription>{deleting && !rentalDeletable(deleting.used_qty) ? t("rentals.errors.rental_item_in_use") : t("rentals.deleteDesc", { name: deleting?.name ?? "" })}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel disabled={remove.isPending}>{t("common.cancel")}</AlertDialogCancel>
        <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={remove.isPending || !deleting || !rentalDeletable(deleting.used_qty)} onClick={e => { e.preventDefault(); if (deleting) remove.mutate(deleting); }}>{t("rentals.delete")}</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
    <Dialog open={!!selected} onOpenChange={open => { if (!open) setSelected(null); }}><DialogContent><DialogHeader><DialogTitle><bdi>{selected?.name}</bdi></DialogTitle></DialogHeader>
      <Label htmlFor="rental-qty">{t("rentals.quantity")}</Label><Input id="rental-qty" type="number" min="1" step="1" max={currentSelected ? rentalAvailable(currentSelected.total_qty,currentSelected.used_qty) : 0} value={Number.isFinite(qty) ? qty : ""} onChange={e => setQty(e.target.value === "" ? NaN : Number(e.target.value))} />
      <div className="flex justify-between gap-3"><span>{t("rentals.amount")}</span><bdi className="font-semibold">{Number.isFinite(qty) ? qty * (selected?.price ?? 0) : 0} ؋</bdi></div>
      <DialogFooter><Button variant="outline" onClick={() => setSelected(null)}>{t("common.cancel")}</Button><Button disabled={issue.isPending || !visitId || !currentSelected || !rentalQuantityValid(qty,currentSelected.total_qty,currentSelected.used_qty)} onClick={() => issue.mutate()}>{t("rentals.issue")}</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>;
}