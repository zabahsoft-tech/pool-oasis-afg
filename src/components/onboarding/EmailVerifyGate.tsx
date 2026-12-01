import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { MailCheck, MailWarning, LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { emailGrace } from "@/lib/auth/emailGrace";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function useResend() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const resend = async () => {
    if (!user?.email) return;
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: user.email,
      options: { emailRedirectTo: `${window.location.origin}/app` },
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success(t("verify.sent"));
  };
  return { resend, busy };
}

/** Shows a countdown banner while unverified; blocks the app after the grace period. */
export function EmailVerifyGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user, roles, signOut, refresh } = useAuth();
  const { resend, busy } = useResend();
  const [newEmail, setNewEmail] = useState("");
  const [checking, setChecking] = useState(false);
  const g = emailGrace(user);

  if (g.verified || roles.includes("super_admin")) return <>{children}</>;

  const recheck = async () => {
    setChecking(true);
    await supabase.auth.refreshSession();
    await refresh();
    setChecking(false);
  };

  if (g.expired) {
    const changeEmail = async () => {
      const { error } = await supabase.auth.updateUser(
        { email: newEmail },
        { emailRedirectTo: `${window.location.origin}/app` },
      );
      if (error) toast.error(error.message);
      else toast.success(t("verify.sent"));
    };
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MailWarning className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-semibold">{t("verify.blockedTitle")}</h1>
              <p className="text-sm text-muted-foreground">{t("verify.blockedDesc", { email: user?.email })}</p>
            </div>
            <div className="grid gap-2">
              <Button onClick={resend} disabled={busy}>{t("verify.resend")}</Button>
              <Button variant="outline" onClick={recheck} disabled={checking} className="gap-2">
                <RefreshCw className="h-4 w-4" />{t("verify.iVerified")}
              </Button>
            </div>
            <div className="space-y-2 text-start">
              <p className="text-xs text-muted-foreground">{t("verify.wrongEmail")}</p>
              <div className="flex gap-2">
                <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="name@example.com" />
                <Button variant="secondary" disabled={!newEmail} onClick={changeEmail}>{t("verify.change")}</Button>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="gap-2" onClick={signOut}>
              <LogOut className="h-4 w-4" />{t("common.signOut", { defaultValue: "Sign out" })}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
      <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-2 border-b border-primary/20 bg-primary/10 px-4 py-2 text-sm text-foreground">
        <MailCheck className="h-4 w-4 text-primary" />
        <span>{t("verify.banner", { count: g.daysLeft })}</span>
        <Button size="sm" variant="link" className="h-auto p-0" onClick={resend} disabled={busy}>
          {t("verify.resend")}
        </Button>
      </div>
      {children}
    </>
  );
}
