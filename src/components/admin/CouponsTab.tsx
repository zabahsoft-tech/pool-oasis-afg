import { appDate } from '@/lib/dates/calendar';
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Power } from "lucide-react";

export function CouponsTab() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();

  const { data: coupons = [] } = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plan_coupons").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const [form, setForm] = useState({
    code: "", percent_off: "", amount_off: "", max_redemptions: "", expires_at: "",
  });

  const create = useMutation({
    mutationFn: async () => {
      const payload: any = {
        code: form.code.trim().toUpperCase(),
        percent_off: form.percent_off ? Number(form.percent_off) : null,
        amount_off: form.amount_off ? Number(form.amount_off) : null,
        max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
        expires_at: form.expires_at || null,
      };
      const { error } = await supabase.from("plan_coupons").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("coupons.created"));
      setForm({ code: "", percent_off: "", amount_off: "", max_redemptions: "", expires_at: "" });
      qc.invalidateQueries({ queryKey: ["admin-coupons"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("plan_coupons").update({ active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-coupons"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-base">{t("coupons.new")}</CardTitle></CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            <div><Label className="text-xs">{t("coupons.code")}</Label>
              <Input dir="ltr" className="text-start" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="WELCOME10" />
            </div>
            <div><Label className="text-xs">{t("coupons.percentOff")}</Label>
              <Input type="number" value={form.percent_off} onChange={(e) => setForm({ ...form, percent_off: e.target.value })} />
            </div>
            <div><Label className="text-xs">{t("coupons.amountOff")}</Label>
              <Input type="number" value={form.amount_off} onChange={(e) => setForm({ ...form, amount_off: e.target.value })} />
            </div>
            <div><Label className="text-xs">{t("coupons.maxRedemptions")}</Label>
              <Input type="number" value={form.max_redemptions} onChange={(e) => setForm({ ...form, max_redemptions: e.target.value })} />
            </div>
            <div><Label className="text-xs">{t("coupons.expiresAt")}</Label>
              <Input dir="ltr" className="text-start" type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
            </div>
          </div>
          <div className="mt-3">
            <Button disabled={!form.code || create.isPending} onClick={() => create.mutate()}>
              <Plus className="h-4 w-4 me-1" /> {t("coupons.create")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("coupons.title")}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b">
                  <th className="text-start py-2 px-2">{t("coupons.code")}</th>
                  <th className="text-end py-2 px-2">{t("coupons.discount")}</th>
                  <th className="text-end py-2 px-2">{t("coupons.usage")}</th>
                  <th className="text-start py-2 px-2">{t("coupons.expiresAt")}</th>
                  <th className="text-start py-2 px-2">{t("common.status")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c: any) => (
                  <tr key={c.id} className="border-b">
                    <td className="py-2 px-2 font-mono text-start"><bdi dir="ltr">{c.code}</bdi></td>
                    <td className="py-2 px-2 text-end">
                      <bdi dir="ltr">{c.percent_off ? `${c.percent_off}%` : c.amount_off ? c.amount_off.toLocaleString(i18n.language) : "—"}</bdi>
                    </td>
                    <td className="py-2 px-2 text-end"><bdi dir="ltr">{c.redeemed_count} / {c.max_redemptions ?? "∞"}</bdi></td>
                    <td className="py-2 px-2 text-start text-xs whitespace-nowrap"><bdi dir="ltr">{c.expires_at ? appDate(new Date(c.expires_at), i18n.language) : "—"}</bdi></td>
                    <td className="py-2 px-2">
                      <Badge variant="secondary" className={c.active ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}>
                        {c.active ? t("coupons.active") : t("coupons.inactive")}
                      </Badge>
                    </td>
                    <td className="py-2 px-2 text-end">
                      <Button size="sm" variant="ghost" onClick={() => toggle.mutate({ id: c.id, active: !c.active })}>
                        <Power className="h-3 w-3" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {coupons.length === 0 && (
                  <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">—</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
