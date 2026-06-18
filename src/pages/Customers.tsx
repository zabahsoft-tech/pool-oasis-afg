import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Search } from "lucide-react";
import { MembershipBadge } from "@/components/MembershipBadge";
import { ListSkeleton } from "@/components/skeletons/Skeletons";

interface CustomerRow {
  id: string;
  member_code: string;
  full_name: string;
  phone: string | null;
  gender: string | null;
  status: string;
}

export default function Customers() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    member_code: "",
    full_name: "",
    father_name: "",
    phone: "",
    gender: "male",
    national_id: "",
    emergency_contact: "",
    notes: "",
  });

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["customers", debounced],
    queryFn: async () => {
      let q = supabase
        .from("customers")
        .select("id, member_code, full_name, phone, gender, status")
        .order("created_at", { ascending: false })
        .limit(200);
      if (debounced.trim()) {
        q = q.or(
          `full_name.ilike.%${debounced}%,member_code.ilike.%${debounced}%,phone.ilike.%${debounced}%`,
        );
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as CustomerRow[];
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { data: tenantId } = await (supabase.rpc as any)("current_tenant_id");
      if (!tenantId) throw new Error("No tenant");
      const { error } = await supabase.from("customers").insert({
        ...form,
        tenant_id: tenantId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Customer created");
      setOpen(false);
      setForm({
        member_code: "", full_name: "", father_name: "", phone: "",
        gender: "male", national_id: "", emergency_contact: "", notes: "",
      });
      qc.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("customers.title")}</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 me-2" />{t("customers.new")}</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{t("customers.new")}</DialogTitle></DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1"><Label>{t("customers.memberCode")}</Label>
                <Input value={form.member_code} onChange={(e) => setForm({ ...form, member_code: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("customers.fullName")}</Label>
                <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("customers.fatherName")}</Label>
                <Input value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("common.phone")}</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t("customers.gender")}</Label>
                <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">{t("customers.male")}</SelectItem>
                    <SelectItem value="female">{t("customers.female")}</SelectItem>
                    <SelectItem value="other">{t("customers.other")}</SelectItem>
                  </SelectContent>
                </Select></div>
              <div className="space-y-1"><Label>{t("customers.nationalId")}</Label>
                <Input value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} /></div>
              <div className="space-y-1 md:col-span-2"><Label>{t("customers.emergencyContact")}</Label>
                <Input value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} /></div>
              <div className="space-y-1 md:col-span-2"><Label>{t("customers.notes")}</Label>
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={() => create.mutate()} disabled={create.isPending || !form.member_code || !form.full_name}>{t("common.save")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="ps-9" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <ListSkeleton rows={6} />
          ) : customers.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {customers.map((c) => (
                <li key={c.id}>
                  <Link to={`/app/customers/${c.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-accent transition-colors">
                    <div className="min-w-0">
                      <div className="font-medium">{c.full_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {c.member_code} · {c.phone ?? "—"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <MembershipBadge customerId={c.id} />
                      <Badge variant={c.status === "active" ? "default" : "secondary"}>
                        {c.status === "active" ? t("customers.active") : t("customers.inactive")}
                      </Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
