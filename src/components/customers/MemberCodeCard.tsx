import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { formatMemberCode } from "@/lib/memberCode";

export function MemberCodeCard({ tenantId }: { tenantId: string }) {
  const { t } = useTranslation();
  const [prefix, setPrefix] = useState("C-");
  const [digits, setDigits] = useState(5);
  const [seq, setSeq] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (supabase.from("tenants") as any).select("member_code_prefix, member_code_digits, member_code_seq")
      .eq("id", tenantId).maybeSingle().then(({ data }: any) => {
        if (!data) return;
        setPrefix(data.member_code_prefix ?? ""); setDigits(data.member_code_digits ?? 5); setSeq(data.member_code_seq ?? 0);
      });
  }, [tenantId]);

  const save = async () => {
    setSaving(true);
    const { error } = await (supabase.from("tenants") as any)
      .update({ member_code_prefix: prefix.trim(), member_code_digits: Math.max(1, Math.min(10, digits)) }).eq("id", tenantId);
    setSaving(false);
    error ? toast.error(error.message) : toast.success(t("common.saved"));
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{t("customers.cx.codeSettings")}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("customers.cx.codeSettingsHint")}</p>
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <div className="space-y-1"><Label>{t("customers.cx.prefix")}</Label>
            <Input dir="ltr" value={prefix} maxLength={10} onChange={(e) => setPrefix(e.target.value.toUpperCase())} /></div>
          <div className="space-y-1"><Label>{t("customers.cx.digits")}</Label>
            <Input type="number" min={1} max={10} value={digits} onChange={(e) => setDigits(Number(e.target.value))} /></div>
        </div>
        <div className="text-sm">{t("customers.cx.nextCode")}: <span className="font-mono font-semibold" dir="ltr">{formatMemberCode(prefix, digits, seq + 1)}</span></div>
        <Button onClick={save} disabled={saving}>{t("common.save")}</Button>
      </CardContent>
    </Card>
  );
}
