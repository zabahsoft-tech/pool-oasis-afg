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
import { AvatarUploader } from "./AvatarUploader";
import { toast } from "sonner";
import { z } from "zod";

export interface ProfileFormProps {
  userId: string;             // profile row id
  ownerId: string;            // who owns the avatar folder (same as userId for self/staff)
  isAdminView?: boolean;      // shows admin_notes
  onSaved?: () => void;
}

const schema = z.object({
  full_name: z.string().trim().max(120),
  phone: phoneSchema.optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  postal_code: z.string().trim().max(20).optional().nullable(),
  dob: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  emergency_contact_name: z.string().trim().max(120).optional().nullable(),
  emergency_contact_phone: phoneSchema.optional().nullable(),
  medical_notes: z.string().trim().max(1000).optional().nullable(),
  swim_level: z.string().optional().nullable(),
  preferred_language: z.string().optional().nullable(),
  admin_notes: z.string().trim().max(1000).optional().nullable(),
});

type FormShape = z.infer<typeof schema> & { avatar_url: string | null };

const EMPTY: FormShape = {
  full_name: "", phone: "", address: "", city: "", postal_code: "",
  dob: "", gender: "", emergency_contact_name: "", emergency_contact_phone: "",
  medical_notes: "", swim_level: "", preferred_language: "", admin_notes: "",
  avatar_url: null,
};

export function ProfileForm({ userId, ownerId, isAdminView, onSaved }: ProfileFormProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FormShape>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (data) {
        setForm({
          full_name: data.full_name ?? "",
          phone: data.phone ?? "",
          address: (data as any).address ?? "",
          city: (data as any).city ?? "",
          postal_code: (data as any).postal_code ?? "",
          dob: (data as any).dob ?? "",
          gender: (data as any).gender ?? "",
          emergency_contact_name: (data as any).emergency_contact_name ?? "",
          emergency_contact_phone: (data as any).emergency_contact_phone ?? "",
          medical_notes: (data as any).medical_notes ?? "",
          swim_level: (data as any).swim_level ?? "",
          preferred_language: (data as any).preferred_language ?? "",
          admin_notes: (data as any).admin_notes ?? "",
          avatar_url: (data as any).avatar_url ?? null,
        });
      }
      setLoading(false);
    })();
  }, [userId]);

  const set = <K extends keyof FormShape>(k: K, v: FormShape[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!isValidPhone(form.phone) || !isValidPhone(form.emergency_contact_phone)) { toast.error(t("phoneValidation.invalid")); return; }
    const parsed = schema.safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.errors[0]?.message ?? t("profile.invalid")); return; }
    setSaving(true);
    const payload: any = { ...parsed.data, avatar_url: form.avatar_url };
    if (!payload.dob) payload.dob = null;
    if (!isAdminView) delete payload.admin_notes;
    const { error } = await supabase.from("profiles").update(payload).eq("id", userId);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success(t("profile.saved")); onSaved?.(); }
  };

  if (loading) return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-16 w-16 rounded-full bg-muted animate-pulse" />
        <div className="h-4 w-32 bg-muted animate-pulse rounded" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="h-3 w-24 bg-muted animate-pulse rounded" />
            <div className="h-10 w-full bg-muted animate-pulse rounded" />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <AvatarUploader
        userId={ownerId}
        path={form.avatar_url}
        name={form.full_name}
        editable={ownerId === userId}
        onChange={async (p) => {
          set("avatar_url", p);
          await supabase.from("profiles").update({ avatar_url: p }).eq("id", userId);
        }}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label={t("profile.fields.fullName")}><Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} /></Field>
        <Field label={t("profile.fields.phone")}><PhoneInput value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label={t("profile.fields.dob")}><Input type="date" value={form.dob ?? ""} onChange={(e) => set("dob", e.target.value)} /></Field>
        <Field label={t("profile.fields.gender")}>
          <Select value={form.gender ?? ""} onValueChange={(v) => set("gender", v)}>
            <SelectTrigger><SelectValue placeholder={t("profile.placeholder")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="male">{t("profile.gender.male")}</SelectItem>
              <SelectItem value="female">{t("profile.gender.female")}</SelectItem>
              <SelectItem value="other">{t("profile.gender.other")}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("profile.fields.address")} className="md:col-span-2"><Input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} /></Field>
        <Field label={t("profile.fields.city")}><Input value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} /></Field>
        <Field label={t("profile.fields.postalCode")}><Input value={form.postal_code ?? ""} onChange={(e) => set("postal_code", e.target.value)} /></Field>
        <Field label={t("profile.fields.emergencyName")}><Input value={form.emergency_contact_name ?? ""} onChange={(e) => set("emergency_contact_name", e.target.value)} /></Field>
        <Field label={t("profile.fields.emergencyPhone")}><PhoneInput value={form.emergency_contact_phone ?? ""} onChange={(e) => set("emergency_contact_phone", e.target.value)} /></Field>
        <Field label={t("profile.fields.swimLevel")}>
          <Select value={form.swim_level ?? ""} onValueChange={(v) => set("swim_level", v)}>
            <SelectTrigger><SelectValue placeholder={t("profile.placeholder")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="beginner">{t("profile.swim.beginner")}</SelectItem>
              <SelectItem value="intermediate">{t("profile.swim.intermediate")}</SelectItem>
              <SelectItem value="advanced">{t("profile.swim.advanced")}</SelectItem>
              <SelectItem value="competitive">{t("profile.swim.competitive")}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("profile.fields.preferredLanguage")}>
          <Select value={form.preferred_language ?? ""} onValueChange={(v) => set("preferred_language", v)}>
            <SelectTrigger><SelectValue placeholder={t("profile.placeholder")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="en">{t("profile.language.en")}</SelectItem>
              <SelectItem value="fa">{t("profile.language.fa")}</SelectItem>
              <SelectItem value="ps">{t("profile.language.ps")}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("profile.fields.medicalNotes")} className="md:col-span-2">
          <Textarea rows={2} value={form.medical_notes ?? ""} onChange={(e) => set("medical_notes", e.target.value)} />
        </Field>
        {isAdminView && (
          <Field label={t("profile.fields.adminNotes")} className="md:col-span-2">
            <Textarea rows={2} value={form.admin_notes ?? ""} onChange={(e) => set("admin_notes", e.target.value)} />
          </Field>
        )}
      </div>

      <Button onClick={save} disabled={saving}>{saving ? t("profile.saving") : t("profile.save")}</Button>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
