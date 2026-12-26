import { useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { contactSchema } from "@/lib/websiteContact";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PhoneInput } from "@/components/ui/phone-input";
import { Button } from "@/components/ui/button";
import { Send, CheckCircle2 } from "lucide-react";
export function ContactForm() {
  const { t } = useTranslation();
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", trap: "" });
  const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false); const [error, setError] = useState("");
  const change = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  return <div className="rounded-3xl border bg-card p-6 md:p-8">
    <h2 className="font-display text-2xl font-semibold">{t("websiteContact.formTitle")}</h2><p className="mt-2 text-sm text-muted-foreground">{t("websiteContact.formDescription")}</p>
    {sent ? <div role="status" className="mt-8 space-y-4"><CheckCircle2 className="h-10 w-10 text-primary" /><p>{t("websiteContact.success")}</p><Button variant="outline" onClick={() => setSent(false)}>{t("websiteContact.another")}</Button></div> :
    <form className="mt-6 space-y-4" onSubmit={async (e) => {
      e.preventDefault(); setError(""); const parsed = contactSchema.safeParse(form);
      if (!parsed.success) { setError(t("websiteContact.invalid")); return; }
      setBusy(true);
      try { const { data, error } = await supabase.functions.invoke("website-contact", { body: parsed.data }); if (error || !data?.ok) throw new Error(); setSent(true); setForm({ name: "", email: "", phone: "", message: "", trap: "" }); }
      catch { setError(t("websiteContact.failed")); } finally { setBusy(false); }
    }}>
      <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="contact-name">{t("common.name")}</Label><Input id="contact-name" required maxLength={100} autoComplete="name" value={form.name} onChange={(e) => change("name", e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="contact-email">{t("common.email")}</Label><Input id="contact-email" required type="email" maxLength={255} autoComplete="email" dir="ltr" value={form.email} onChange={(e) => change("email", e.target.value)} /></div></div>
      <div className="space-y-2"><Label htmlFor="contact-phone">{t("websiteContact.phone")}</Label><PhoneInput id="contact-phone" value={form.phone} onChange={(e) => change("phone", e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="contact-message">{t("websiteContact.message")}</Label><Textarea id="contact-message" required maxLength={3000} rows={6} value={form.message} onChange={(e) => change("message", e.target.value)} /></div>
      <div aria-hidden="true" className="hidden"><input tabIndex={-1} autoComplete="off" value={form.trap} onChange={(e) => change("trap", e.target.value)} /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl"><Send aria-hidden className="h-4 w-4 me-2" />{t(busy ? "websiteContact.sending" : "websiteContact.send")}</Button>
    </form>}
  </div>;
}