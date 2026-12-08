import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Building2, Users, Clock, LogOut, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { cn } from "@/lib/utils";

type Pool = { id: string; name: string; city: string | null };

export default function Welcome() {
  const { t } = useTranslation();
  const { user, refresh, signOut } = useAuth();
  const qc = useQueryClient();
  const [mode, setMode] = useState<"create" | "join">("create");
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState({ name: "", city: "", phone: "" });
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Pool | null>(null);
  const [note, setNote] = useState("");

  const { data: request } = useQuery({
    queryKey: ["my-join-request", user?.id],
    enabled: !!user,
    refetchInterval: 15000,
    queryFn: async () => {
      const { data } = await (supabase as any).from("tenant_join_requests")
        .select("id,status,requested_name,decline_reason,created_at,tenants:requested_tenant_id(name)")
        .eq("user_id", user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (data?.status === "approved") { await refresh(); }
      return data;
    },
  });

  const { data: results = [] } = useQuery({
    queryKey: ["pool-search", q],
    enabled: q.trim().length >= 2 && !picked,
    queryFn: async () => {
      const { data } = await (supabase.rpc as any)("search_active_pools", { _q: q.trim() });
      return (data ?? []) as Pool[];
    },
  });

  const create = async () => {
    if (!pool.name.trim()) return toast.error(t("onboarding.nameRequired"));
    if (!isValidPhone(pool.phone)) return toast.error(t("phoneValidation.invalid"));
    setBusy(true);
    const { error } = await (supabase.rpc as any)("create_own_tenant", { _name: pool.name, _city: pool.city, _phone: normalizePhone(pool.phone) });
    setBusy(false);
    if (error) return toast.error(error.message);
    window.location.assign("/app/onboarding");
  };

  const join = async () => {
    if (!picked && !q.trim()) return toast.error(t("welcome.pickPool"));
    setBusy(true);
    const { error } = await (supabase as any).from("tenant_join_requests").insert({
      user_id: user!.id, requested_tenant_id: picked?.id ?? null,
      requested_name: picked?.name ?? q.trim(), note: note.trim() || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t("welcome.sent"));
    qc.invalidateQueries({ queryKey: ["my-join-request"] });
  };

  const cancel = async () => {
    await (supabase as any).from("tenant_join_requests").update({ status: "cancelled" }).eq("id", request.id);
    qc.invalidateQueries({ queryKey: ["my-join-request"] });
  };

  const pending = request?.status === "pending";
  const declined = request?.status === "declined";

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <div className="w-full max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{t("welcome.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("welcome.subtitle", { email: user?.email })}</p>
          </div>
          <div className="w-32"><LanguageSwitcher /></div>
        </div>

        {pending ? (
          <Card><CardContent className="p-6 space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Clock className="h-6 w-6" /></div>
            <h2 className="text-lg font-semibold">{t("welcome.pendingTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("welcome.pendingDesc", { name: request.tenants?.name ?? request.requested_name })}</p>
            <Button variant="outline" onClick={cancel}>{t("welcome.cancel")}</Button>
          </CardContent></Card>
        ) : (
          <>
            {declined && (
              <div className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm">
                <XCircle className="h-4 w-4 mt-0.5 text-destructive" />
                <span>{t("welcome.declined")}{request.decline_reason ? ` — ${request.decline_reason}` : ""}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              {([["create", Building2], ["join", Users]] as const).map(([m, Icon]) => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className={cn("rounded-xl border bg-card p-4 text-start transition",
                    mode === m ? "border-primary ring-2 ring-primary/20" : "hover:bg-muted/50")}>
                  <Icon className="h-5 w-5 text-primary mb-2" />
                  <div className="font-medium">{t(`welcome.${m}Title`)}</div>
                  <div className="text-xs text-muted-foreground">{t(`welcome.${m}Desc`)}</div>
                </button>
              ))}
            </div>
            <Card><CardContent className="p-6 space-y-4">
              {mode === "create" ? (
                <>
                  <div className="space-y-2"><Label>{t("auth.poolName")}</Label>
                    <Input value={pool.name} onChange={(e) => setPool({ ...pool, name: e.target.value })} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2"><Label>{t("auth.city")}</Label>
                      <Input value={pool.city} onChange={(e) => setPool({ ...pool, city: e.target.value })} /></div>
                    <div className="space-y-2"><Label>{t("common.phone")}</Label>
                      <PhoneInput value={pool.phone} onChange={(e) => setPool({ ...pool, phone: e.target.value })} /></div>
                  </div>
                  <Button className="w-full" disabled={busy} onClick={create}>{t("welcome.createBtn")}</Button>
                </>
              ) : (
                <>
                  <div className="space-y-2 relative"><Label>{t("welcome.poolSearch")}</Label>
                    <Input value={picked ? picked.name : q} onChange={(e) => { setPicked(null); setQ(e.target.value); }} placeholder={t("welcome.poolSearchHint")} />
                    {!picked && results.length > 0 && (
                      <div className="absolute z-10 mt-1 w-full rounded-md border bg-popover shadow-md">
                        {results.map((r) => (
                          <button key={r.id} type="button" onClick={() => setPicked(r)} className="block w-full px-3 py-2 text-start text-sm hover:bg-muted">
                            {r.name}{r.city ? <span className="text-muted-foreground"> · {r.city}</span> : null}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-2"><Label>{t("welcome.note")}</Label>
                    <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("welcome.noteHint")} /></div>
                  <Button className="w-full" disabled={busy} onClick={join}>{t("welcome.joinBtn")}</Button>
                </>
              )}
            </CardContent></Card>
          </>
        )}
        <div className="text-center">
          <Button variant="ghost" size="sm" className="gap-2" onClick={signOut}><LogOut className="h-4 w-4" />{t("nav.signOut")}</Button>
        </div>
      </div>
    </div>
  );
}
