import { useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { KeyRound, Eye, EyeOff } from "lucide-react";

export function ProfilePasswordCard() {
  const { t } = useTranslation();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (pw.length < 8) { toast.error(t("profile.password.tooShort", { defaultValue: "Use at least 8 characters." })); return; }
    if (pw !== confirm) { toast.error(t("profile.password.mismatch", { defaultValue: "Passwords do not match." })); return; }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setPw(""); setConfirm("");
    toast.success(t("profile.password.updated", { defaultValue: "Password updated." }));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          {t("profile.password.title", { defaultValue: "Change password" })}
        </CardTitle>
        <CardDescription>
          {t("profile.password.desc", { defaultValue: "Set a strong password — at least 8 characters." })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>{t("profile.password.new", { defaultValue: "New password" })}</Label>
            <div className="relative">
              <Input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} className="pe-9" autoComplete="new-password" />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <Label>{t("profile.password.confirm", { defaultValue: "Confirm password" })}</Label>
            <Input type={show ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </div>
        </div>
        <Button onClick={submit} disabled={saving || !pw}>
          {saving ? "…" : t("profile.password.save", { defaultValue: "Update password" })}
        </Button>
      </CardContent>
    </Card>
  );
}
