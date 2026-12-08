import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  full_name: z.string().trim().min(1).max(120),
  father_name: z.string().trim().max(120).optional().nullable(),
  phone: phoneSchema.optional().nullable(),
  birth_date: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  national_id: z.string().trim().max(60).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  postal_code: z.string().trim().max(20).optional().nullable(),
  emergency_contact_name: z.string().trim().max(120).optional().nullable(),
  emergency_contact_phone: phoneSchema.optional().nullable(),
  medical_notes: z.string().trim().max(1000).optional().nullable(),
  swim_level: z.string().optional().nullable(),
  preferred_language: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  admin_notes: z.string().trim().max(1000).optional().nullable(),
});

type FormShape = z.infer<typeof schema>;

const EMPTY: FormShape = {
  full_name: "", father_name: "", phone: "", birth_date: "", gender: "",
  national_id: "", address: "", city: "", postal_code: "",
  emergency_contact_name: "", emergency_contact_phone: "",
  medical_notes: "", swim_level: "", preferred_language: "",
  notes: "", admin_notes: "",
};

interface Props {
  customerId: string;
  isAdminView?: boolean;
  onSaved?: () => void;
}

export function CustomerProfileForm({ customerId, isAdminView, onSaved }: Props) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FormShape>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase.from("customers").select("*").eq("id", customerId).maybeSingle();
      if (data) {
        setForm({
          full_name: data.full_name ?? "",
          father_name: data.father_name ?? "",
          phone: data.phone ?? "",
          birth_date: data.birth_date ?? "",
          gender: data.gender ?? "",
          national_id: data.national_id ?? "",
          address: (data as any).address ?? "",
          city: (data as any).city ?? "",
          postal_code: (data as any).postal_code ?? "",
          emergency_contact_name: (data as any).emergency_contact_name ?? "",
          emergency_contact_phone: (data as any).emergency_contact_phone ?? "",
          medical_notes: (data as any).medical_notes ?? "",
          swim_level: (data as any).swim_level ?? "",
          preferred_language: (data as any).preferred_language ?? "",
          notes: data.notes ?? "",
          admin_notes: (data as any).admin_notes ?? "",
        });
      }
      setLoading(false);
    })();
  }, [customerId]);

  const set = <K extends keyof FormShape>(k: K, v: FormShape[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!isValidPhone(form.phone) || !isValidPhone(form.emergency_contact_phone)) { toast.error(t("phoneValidation.invalid")); return; }
    const parsed = schema.safeParse(form);
    if (!parsed.success) { toast.error(t("profile.invalid")); return; }
    setSaving(true);
    const payload: any = { ...parsed.data };
    if (!payload.birth_date) payload.birth_date = null;
    if (!isAdminView) delete payload.admin_notes;
    const { error } = await supabase.from("customers").update(payload).eq("id", customerId);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success(t("profile.saved")); onSaved?.(); }
  };

  if (loading) return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-3 w-24 bg-muted animate-pulse rounded" />
          <div className="h-10 w-full bg-muted animate-pulse rounded" />
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <F label={t("profile.fields.fullName")}><Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} /></F>
        <F label={t("profile.fields.fatherName")}><Input value={form.father_name ?? ""} onChange={(e) => set("father_name", e.target.value)} /></F>
        <F label={t("profile.fields.phone")}><PhoneInput value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></F>
        <F label={t("profile.fields.nationalId")}><Input value={form.national_id ?? ""} onChange={(e) => set("national_id", e.target.value)} /></F>
        <F label={t("profile.fields.dob")}><Input type="date" value={form.birth_date ?? ""} onChange={(e) => set("birth_date", e.target.value)} /></F>
        <F label={t("profile.fields.gender")}>
          <Select value={form.gender ?? ""} onValueChange={(v) => set("gender", v)}>
            <SelectTrigger><SelectValue placeholder={t("profile.placeholder")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="male">{t("profile.gender.male")}</SelectItem>
              <SelectItem value="female">{t("profile.gender.female")}</SelectItem>
              <SelectItem value="other">{t("profile.gender.other")}</SelectItem>
            </SelectContent>
          </Select>
        </F>
        <F label={t("profile.fields.address")} className="md:col-span-2"><Input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} /></F>
        <F label={t("profile.fields.city")}><Input value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} /></F>
        <F label={t("profile.fields.postalCode")}><Input value={form.postal_code ?? ""} onChange={(e) => set("postal_code", e.target.value)} /></F>
        <F label={t("profile.fields.emergencyName")}><Input value={form.emergency_contact_name ?? ""} onChange={(e) => set("emergency_contact_name", e.target.value)} /></F>
        <F label={t("profile.fields.emergencyPhone")}><PhoneInput value={form.emergency_contact_phone ?? ""} onChange={(e) => set("emergency_contact_phone", e.target.value)} /></F>
        <F label={t("profile.fields.swimLevel")}>
          <Select value={form.swim_level ?? ""} onValueChange={(v) => set("swim_level", v)}>
            <SelectTrigger><SelectValue placeholder={t("profile.placeholder")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner">{t("profile.swim.beginner")}</SelectItem>
              <SelectItem value="intermediate">{t("profile.swim.intermediate")}</SelectItem>
              <SelectItem value="advanced">{t("profile.swim.advanced")}</SelectItem>
              <SelectItem value="competitive">{t("profile.swim.competitive")}</SelectItem>
            </SelectContent>
          </Select>
        </F>
        <F label={t("profile.fields.preferredLanguage")}>
          <Select value={form.preferred_language ?? ""} onValueChange={(v) => set("preferred_language", v)}>
            <SelectTrigger><SelectValue placeholder={t("profile.placeholder")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="en">{t("profile.language.en")}</SelectItem>
              <SelectItem value="fa">{t("profile.language.fa")}</SelectItem>
              <SelectItem value="ps">{t("profile.language.ps")}</SelectItem>
            </SelectContent>
          </Select>
        </F>
        <F label={t("profile.fields.medicalNotes")} className="md:col-span-2">
          <Textarea rows={2} value={form.medical_notes ?? ""} onChange={(e) => set("medical_notes", e.target.value)} />
        </F>
        <F label={t("profile.fields.notes")} className="md:col-span-2">
          <Textarea rows={2} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
        </F>
        {isAdminView && (
          <F label={t("profile.fields.adminNotes")} className="md:col-span-2">
            <Textarea rows={2} value={form.admin_notes ?? ""} onChange={(e) => set("admin_notes", e.target.value)} />
          </F>
        )}
      </div>
      <Button onClick={save} disabled={saving}>{saving ? t("profile.saving") : t("profile.save")}</Button>
    </div>
  );
}

function F({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
