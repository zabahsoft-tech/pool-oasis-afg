import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, KeyRound } from "lucide-react";

type Status = "available" | "assigned" | "maintenance" | "lost";

const STATUS_TONE: Record<Status, string> = {
  available: "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15",
  assigned: "bg-amber-500/10 text-amber-600 hover:bg-amber-500/15",
  maintenance: "bg-slate-500/10 text-slate-600 hover:bg-slate-500/15",
  lost: "bg-rose-500/10 text-rose-600 hover:bg-rose-500/15",
};

export default function Keys() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [notes, setNotes] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkPrefixes, setBulkPrefixes] = useState("A,B,C");
  const [bulkStart, setBulkStart] = useState(0);
  const [bulkEnd, setBulkEnd] = useState(100);
  const [bulkPad, setBulkPad] = useState(3);
  const [bulkSep, setBulkSep] = useState("-");

  const { data: keys = [] } = useQuery({
    queryKey: ["pool_keys"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pool_keys")
        .select("id, key_code, status, notes")
        .order("key_code");
      if (error) throw error;
      return data ?? [];
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const { error } = await supabase.from("pool_keys").insert({
        tenant_id: tenantId, key_code: code, notes,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("feedback.toast.keyCreated"));
      setOpen(false); setCode(""); setNotes("");
      qc.invalidateQueries({ queryKey: ["pool_keys"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Status }) => {
      const { error } = await supabase.from("pool_keys").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pool_keys"] }),
    onError: (e: any) => toast.error(e.message),
  });

  const bulkCreate = useMutation({
    mutationFn: async () => {
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const prefixes = bulkPrefixes.split(",").map((p) => p.trim()).filter(Boolean);
      if (prefixes.length === 0) throw new Error("Enter at least one prefix");
      const lo = Math.min(bulkStart, bulkEnd);
      const hi = Math.max(bulkStart, bulkEnd);
      if (hi - lo > 1000) throw new Error("Range too large (max 1000)");
      const existing = new Set((keys ?? []).map((k: any) => k.key_code));
      const rows: { tenant_id: string; key_code: string }[] = [];
      for (const p of prefixes) {
        for (let i = lo; i <= hi; i++) {
          const num = bulkPad > 0 ? String(i).padStart(bulkPad, "0") : String(i);
          const code = `${p}${bulkSep}${num}`;
          if (!existing.has(code)) rows.push({ tenant_id: tenantId, key_code: code });
        }
      }
      if (rows.length === 0) return { inserted: 0 };
      const { error } = await supabase.from("pool_keys").insert(rows);
      if (error) throw error;
      return { inserted: rows.length };
    },
    onSuccess: (r: any) => {
      toast.success(t("feedback.toast.keysCreated", { count: r.inserted }));
      setBulkOpen(false);
      qc.invalidateQueries({ queryKey: ["pool_keys"] });
    },
    onError: (e: any) => toast.error(e.message),
  });


  const labelFor: Record<Status, string> = {
    available: t("keys.available"),
    assigned: t("keys.assigned"),
    maintenance: t("keys.maintenance"),
    lost: t("keys.lost"),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("keys.title")}</h1>
        <div className="flex items-center gap-2">
          <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
            <DialogTrigger asChild>
              <Button variant="outline"><KeyRound className="h-4 w-4 me-2" />Bulk generate</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Bulk generate keys</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>Prefixes (comma separated)</Label>
                  <Input value={bulkPrefixes} onChange={(e) => setBulkPrefixes(e.target.value)} placeholder="A,B,C" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>From</Label>
                    <Input type="number" value={bulkStart} onChange={(e) => setBulkStart(Number(e.target.value))} />
                  </div>
                  <div className="space-y-1">
                    <Label>To</Label>
                    <Input type="number" value={bulkEnd} onChange={(e) => setBulkEnd(Number(e.target.value))} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Separator</Label>
                    <Input value={bulkSep} onChange={(e) => setBulkSep(e.target.value)} placeholder="-" />
                  </div>
                  <div className="space-y-1">
                    <Label>Pad digits</Label>
                    <Input type="number" min={0} max={6} value={bulkPad} onChange={(e) => setBulkPad(Number(e.target.value))} />
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  Example: {(bulkPrefixes.split(",")[0] || "A").trim()}{bulkSep}
                  {bulkPad > 0 ? String(bulkStart).padStart(bulkPad, "0") : bulkStart}
                  {" … "}
                  {(bulkPrefixes.split(",").slice(-1)[0] || "A").trim()}{bulkSep}
                  {bulkPad > 0 ? String(bulkEnd).padStart(bulkPad, "0") : bulkEnd}
                  {" — "}
                  {Math.max(0, Math.abs(bulkEnd - bulkStart) + 1) * bulkPrefixes.split(",").map(p => p.trim()).filter(Boolean).length} keys
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setBulkOpen(false)}>{t("common.cancel")}</Button>
                <Button onClick={() => bulkCreate.mutate()} disabled={bulkCreate.isPending}>Generate</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 me-2" />{t("keys.new")}</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("keys.new")}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1"><Label>{t("keys.code")}</Label>
                  <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="A-101" /></div>
                <div className="space-y-1"><Label>{t("customers.notes")}</Label>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
                <Button onClick={() => create.mutate()} disabled={!code || create.isPending}>{t("common.save")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>


      <Card>
        <CardContent className="p-4">
          {keys.length === 0 ? (
            <div className="text-center text-muted-foreground p-8">—</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {keys.map((k) => (
                <div key={k.id} className="rounded-xl border p-3 flex flex-col items-start gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold">{k.key_code}</span>
                  </div>
                  <Badge className={STATUS_TONE[k.status as Status]} variant="secondary">
                    {labelFor[k.status as Status]}
                  </Badge>
                  <Select
                    value={k.status}
                    onValueChange={(v) => setStatus.mutate({ id: k.id, status: v as Status })}
                  >
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(["available", "maintenance", "lost"] as Status[]).map((s) => (
                        <SelectItem key={s} value={s} disabled={k.status === "assigned" && s !== "assigned"}>
                          {labelFor[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
