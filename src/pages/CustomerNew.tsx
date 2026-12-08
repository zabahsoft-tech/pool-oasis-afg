import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Hash, Save, UserPlus } from "lucide-react";
import { formatMemberCode } from "@/lib/memberCode";
import { PlanLimitNotice } from "@/components/billing/PlanLimitNotice";
import { usePlanBilling } from "@/hooks/usePlanBilling";
import { isLimitReached } from "@/lib/billing";

const EMPTY = {
  full_name: "", father_name: "", phone: "", gender: "male", birth_date: "", national_id: "",
  address: "", city: "", emergency_contact_name: "", emergency_contact_phone: "",
  swim_level: "", medical_notes: "", notes: "",
};

export default function CustomerNew() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: billing } = usePlanBilling();
  const customerLimitReached = !!billing && (
    billing.read_only || isLimitReached(billing.customers_used, billing.customer_cap)
  );
  const [form, setForm] = useState({ ...EMPTY });
  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const { data: tenant } = useQuery({
    queryKey: ["tenant-member-code"],
    queryFn: async () => {
      const { data: tid } = await (supabase.rpc as any)("current_tenant_id");
      if (!tid) return null;
      const { data } = await (supabase.from("tenants") as any)
        .select("id, member_code_prefix, member_code_digits, member_code_seq").eq("id", tid).maybeSingle();
      return data as { id: string; member_code_prefix: string; member_code_digits: number; member_code_seq: number } | null;
    },
  });
  const preview = tenant
    ? formatMemberCode(tenant.member_code_prefix, tenant.member_code_digits, (tenant.member_code_seq ?? 0) + 1)
    : "…";

  const create = useMutation({
    mutationFn: async (_again: boolean) => {
      if (!tenant) throw new Error("No tenant");
      const payload: any = { tenant_id: tenant.id, member_code: "", status: "active" };
      for (const [k, v] of Object.entries(normalizePhoneFields(form))) payload[k] = v.trim() === "" ? null : v.trim();
      payload.member_code = "";
      // keep legacy emergency_contact text in sync
      payload.emergency_contact = [form.emergency_contact_name, normalizePhone(form.emergency_contact_phone)].filter(Boolean).join(" · ") || null;
      const { data, error } = await supabase.from("customers").insert(payload).select("id, member_code").single();
      if (error) throw error;
      return data;
    },
    onSuccess: (row, again) => {
      toast.success(`${t("customers.cx.created")} · ${row.member_code}`);
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["tenant-member-code"] });
      if (again) setForm({ ...EMPTY });
      else nav(`/app/customers/${row.id}`);
    },
    onError: (e: any) => {
      const code = String(e?.message ?? e);
      const key = code.includes("customer_cap_reached")
        ? "customer_cap_reached"
        : code.includes("plan_expired_read_only")
          ? "plan_expired_read_only"
          : code;
      toast.error(t(`billing.errors.${key}`, { defaultValue: key }));
    },
  });

  const field = (k: keyof typeof EMPTY, label: string, props: any = {}) => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {k.endsWith("phone") ? <PhoneInput value={form[k]} onChange={(e) => set(k, e.target.value)} {...props} /> : <Input value={form[k]} onChange={(e) => set(k, e.target.value)} {...props} />}
    </div>
  );
  const canSave = form.full_name.trim().length > 0 && !!tenant && !create.isPending && !customerLimitReached;

  return (
    <div className="space-y-6 w-full pb-24">
      <div className="flex items-center gap-3 flex-wrap justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/app/customers"><ArrowLeft className="h-4 w-4 rtl:rotate-180" /></Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><UserPlus className="h-6 w-6 text-primary" />{t("customers.new")}</h1>
            <p className="text-sm text-muted-foreground">{t("customers.cx.newHint")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
          <Hash className="h-4 w-4 text-muted-foreground" />
          <div>
            <div className="text-[10px] uppercase text-muted-foreground">{t("customers.memberCode")}</div>
            <div className="font-mono font-semibold" dir="ltr">{preview}</div>
          </div>
        </div>
      </div>

      <PlanLimitNotice resource="customers" />
      {billing?.read_only && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {t("billing.expiredReadOnly")}
        </p>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">{t("customers.cx.basic")}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {field("full_name", `${t("customers.fullName")} *`, { autoFocus: true })}
          {field("father_name", t("customers.fatherName"))}
          <div className="space-y-1.5">
            <Label>{t("customers.gender")}</Label>
            <Select value={form.gender} onValueChange={(v) => set("gender", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="male">{t("customers.male")}</SelectItem>
                <SelectItem value="female">{t("customers.female")}</SelectItem>
                <SelectItem value="other">{t("customers.other")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {field("birth_date", t("customers.birthDate"), { type: "date" })}
          {field("national_id", t("customers.nationalId"))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("customers.cx.contact")}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {field("phone", t("common.phone"), { dir: "ltr", inputMode: "tel" })}
          {field("city", t("customers.cx.city"))}
          <div className="md:col-span-2">{field("address", t("customers.cx.address"))}</div>
          {field("emergency_contact_name", t("customers.cx.emergencyName"))}
          {field("emergency_contact_phone", t("customers.cx.emergencyPhone"), { dir: "ltr", inputMode: "tel" })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("customers.cx.health")}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>{t("customers.cx.swimLevel")}</Label>
            <Select value={form.swim_level || "none"} onValueChange={(v) => set("swim_level", v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {["beginner", "intermediate", "advanced"].map((l) => (
                  <SelectItem key={l} value={l}>{t(`customers.cx.level.${l}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label>{t("customers.cx.medical")}</Label>
            <Textarea rows={2} value={form.medical_notes} onChange={(e) => set("medical_notes", e.target.value)} />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label>{t("customers.notes")}</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-2 flex flex-wrap justify-end gap-2 border-t bg-background/90 backdrop-blur px-2 py-3">
        <Button variant="outline" asChild><Link to="/app/customers">{t("common.cancel")}</Link></Button>
        <Button variant="secondary" disabled={!canSave} onClick={() => create.mutate(true)}>{t("customers.cx.saveAnother")}</Button>
        <Button disabled={!canSave} onClick={() => create.mutate(false)}><Save className="h-4 w-4 me-2" />{t("common.save")}</Button>
      </div>
    </div>
  );
}
