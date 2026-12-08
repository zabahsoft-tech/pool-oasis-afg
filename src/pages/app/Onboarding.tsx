import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AddUserDialog } from "@/components/admin/TenantUsersTab";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Building2, Package, Users, Send, PartyPopper, ArrowLeft, ArrowRight, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { logoStoragePath, TENANT_LOGO_BUCKET } from "@/lib/tenantLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { TelegramLinkCard } from "@/components/notifications/TelegramLinkCard";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "pool", icon: Building2 },
  { key: "package", icon: Package },
  { key: "staff", icon: Users },
  { key: "telegram", icon: Send },
  { key: "done", icon: PartyPopper },
] as const;

export default function Onboarding() {
  const { t } = useTranslation();
  const { tenant, refresh } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState({ name: "", city: "", phone: "", address: "" });
  const [logoDone, setLogoDone] = useState(false);
  const [staffAdded, setStaffAdded] = useState(0);
  const [pkg, setPkg] = useState({ name: "", type: "single" as "single" | "multi_entry" | "time_based", price: "", entries: "", days: "" });

  useEffect(() => {
    if (tenant) setPool({ name: tenant.name ?? "", city: tenant.city ?? "", phone: tenant.phone ?? "", address: tenant.address ?? "" });
    if (tenant?.logo_url) setLogoDone(true);
  }, [tenant?.id]);

  const saveStep = async (n: number, complete = false) => {
    if (!tenant) return;
    await (supabase as any).from("tenants").update({
      onboarding_step: n,
      ...(complete ? { onboarding_completed_at: new Date().toISOString() } : {}),
    }).eq("id", tenant.id);
  };

  const go = async (n: number) => { setStep(n); saveStep(n); };

  const finish = async () => {
    setBusy(true);
    await saveStep(STEPS.length - 1, true);
    await qc.invalidateQueries({ queryKey: ["onboarding"] });
    setBusy(false);
    navigate("/app", { replace: true });
  };

  const savePool = async () => {
    if (!tenant || !pool.name.trim()) return toast.error(t("onboarding.nameRequired"));
    if (!isValidPhone(pool.phone)) return toast.error(t("phoneValidation.invalid"));
    setBusy(true);
    const { error } = await supabase.from("tenants").update(normalizePhoneFields(pool)).eq("id", tenant.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    refresh();
    go(1);
  };

  const uploadLogo = async (file: File) => {
    if (!tenant) return;
    const path = logoStoragePath(tenant.id, file);
    const { error } = await supabase.storage.from(TENANT_LOGO_BUCKET).upload(path, file, { upsert: true, contentType: file.type });
    if (error) return toast.error(error.message);
    await supabase.from("tenants").update({ logo_url: path }).eq("id", tenant.id);
    setLogoDone(true);
    toast.success(t("onboarding.logoSaved"));
  };

  const savePackage = async () => {
    if (!tenant) return;
    if (!pkg.name.trim() || !pkg.price) { go(2); return; }
    setBusy(true);
    const { error } = await supabase.from("packages").insert({
      tenant_id: tenant.id,
      name: pkg.name,
      type: pkg.type,
      price: Number(pkg.price) || 0,
      entries_included: pkg.type === "multi_entry" ? Number(pkg.entries) || null : pkg.type === "single" ? 1 : null,
      duration_days: pkg.type === "time_based" ? Number(pkg.days) || 30 : null,
    } as any);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t("onboarding.packageSaved"));
    go(2);
  };

  const current = STEPS[step];
  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{t("onboarding.title", { name: tenant?.name ?? "" })}</h1>
            <p className="text-sm text-muted-foreground">{t("onboarding.subtitle")}</p>
          </div>
          <div className="w-32"><LanguageSwitcher /></div>
        </div>

        <div className="space-y-3">
          <Progress value={((step + 1) / STEPS.length) * 100} />
          <ol className="flex justify-between">
            {STEPS.map((s, i) => (
              <li key={s.key} className="flex flex-col items-center gap-1 text-xs">
                <span className={cn("flex h-8 w-8 items-center justify-center rounded-full border",
                  i < step ? "bg-primary text-primary-foreground border-primary"
                    : i === step ? "border-primary text-primary" : "text-muted-foreground")}>
                  {i < step ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
                </span>
                <span className={cn("hidden sm:block", i === step ? "text-foreground font-medium" : "text-muted-foreground")}>
                  {t(`onboarding.steps.${s.key}`)}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <Card>
          <CardContent className="p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold">{t(`onboarding.${current.key}.title`)}</h2>
              <p className="text-sm text-muted-foreground">{t(`onboarding.${current.key}.desc`)}</p>
            </div>

            {current.key === "pool" && (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 md:col-span-2"><Label>{t("auth.poolName")}</Label>
                  <Input value={pool.name} onChange={(e) => setPool({ ...pool, name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("auth.city")}</Label>
                  <Input value={pool.city} onChange={(e) => setPool({ ...pool, city: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("common.phone")}</Label>
                  <PhoneInput value={pool.phone} onChange={(e) => setPool({ ...pool, phone: e.target.value })} /></div>
                <div className="space-y-2 md:col-span-2"><Label>{t("onboarding.pool.address")}</Label>
                  <Input value={pool.address} onChange={(e) => setPool({ ...pool, address: e.target.value })} /></div>
                <label className="md:col-span-2 flex cursor-pointer items-center gap-3 rounded-lg border border-dashed p-4 hover:bg-muted/50">
                  {logoDone ? <Check className="h-5 w-5 text-primary" /> : <Upload className="h-5 w-5 text-muted-foreground" />}
                  <span className="text-sm">{logoDone ? t("onboarding.pool.logoDone") : t("onboarding.pool.logo")}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
                </label>
              </div>
            )}

            {current.key === "package" && (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2 grid grid-cols-3 gap-2">
                  {(["single", "multi_entry", "time_based"] as const).map((ty) => (
                    <button key={ty} type="button" onClick={() => setPkg({ ...pkg, type: ty })}
                      className={cn("rounded-lg border p-3 text-sm text-start transition",
                        pkg.type === ty ? "border-primary bg-primary/10" : "hover:bg-muted/50")}>
                      <div className="font-medium">{t(`onboarding.package.types.${ty}`)}</div>
                    </button>
                  ))}
                </div>
                <div className="space-y-2"><Label>{t("onboarding.package.name")}</Label>
                  <Input value={pkg.name} placeholder={t(`onboarding.package.examples.${pkg.type}`)} onChange={(e) => setPkg({ ...pkg, name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("onboarding.package.price")}</Label>
                  <Input type="number" min={0} value={pkg.price} onChange={(e) => setPkg({ ...pkg, price: e.target.value })} /></div>
                {pkg.type === "multi_entry" && (
                  <div className="space-y-2"><Label>{t("onboarding.package.entries")}</Label>
                    <Input type="number" min={1} value={pkg.entries} onChange={(e) => setPkg({ ...pkg, entries: e.target.value })} /></div>
                )}
                {pkg.type === "time_based" && (
                  <div className="space-y-2"><Label>{t("onboarding.package.days")}</Label>
                    <Input type="number" min={1} value={pkg.days} placeholder="30" onChange={(e) => setPkg({ ...pkg, days: e.target.value })} /></div>
                )}
              </div>
            )}

            {current.key === "staff" && (
              <div className="rounded-lg border p-4 flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">{t("onboarding.staff.hint")}{staffAdded > 0 && <span className="ms-2 inline-flex items-center gap-1 text-primary"><Check className="h-4 w-4" />{staffAdded}</span>}</p>
                {tenant && <AddUserDialog tenantId={tenant.id} onCreated={() => { setStaffAdded((n) => n + 1); qc.invalidateQueries({ queryKey: ["hr"] }); }} />}
              </div>
            )}

            {current.key === "telegram" && <TelegramLinkCard />}

            {current.key === "done" && (
              <ul className="grid gap-2 text-sm">
                {["tip1", "tip2", "tip3"].map((k) => (
                  <li key={k} className="flex gap-2"><Check className="h-4 w-4 text-primary mt-0.5" />{t(`onboarding.done.${k}`)}</li>
                ))}
              </ul>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button variant="ghost" disabled={step === 0} onClick={() => go(step - 1)} className="gap-2">
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />{t("onboarding.back")}
              </Button>
              <div className="flex gap-2">
                {step < STEPS.length - 1 && (
                  <Button variant="ghost" onClick={() => (step === 0 ? finish() : go(step + 1))}>
                    {step === 0 ? t("onboarding.skipAll") : t("onboarding.skip")}
                  </Button>
                )}
                {current.key === "pool" && <Button disabled={busy} onClick={savePool} className="gap-2">{t("onboarding.next")}<ArrowRight className="h-4 w-4 rtl:rotate-180" /></Button>}
                {current.key === "package" && <Button disabled={busy} onClick={savePackage} className="gap-2">{t("onboarding.next")}<ArrowRight className="h-4 w-4 rtl:rotate-180" /></Button>}
                {(current.key === "staff" || current.key === "telegram") && <Button onClick={() => go(step + 1)} className="gap-2">{t("onboarding.next")}<ArrowRight className="h-4 w-4 rtl:rotate-180" /></Button>}
                {current.key === "done" && <Button disabled={busy} onClick={finish}>{t("onboarding.goDashboard")}</Button>}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
