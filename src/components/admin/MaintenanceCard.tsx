import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Wrench, Power } from "lucide-react";
import { useMaintenance } from "@/lib/maintenance/useMaintenance";
import { toast } from "sonner";

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function MaintenanceCard() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { data } = useMaintenance();

  const [on, setOn] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [eta, setEta] = useState("");
  const [allowCustomer, setAllowCustomer] = useState(false);

  useEffect(() => {
    if (!data) return;
    setOn(!!data.maintenance_on);
    setTitle(data.title ?? "");
    setMessage(data.message ?? "");
    setEta(toLocalInput(data.eta));
    setAllowCustomer(!!data.allow_customer_portal);
  }, [data?.updated_at]);

  const save = useMutation({
    mutationFn: async (override?: { off?: boolean }) => {
      const { data: res, error } = await (supabase.rpc as any)("set_maintenance", {
        _on: override?.off ? false : on,
        _title: title || null,
        _message: message || null,
        _eta: eta ? new Date(eta).toISOString() : null,
        _tenant_ids: [],
        _allow_customer_portal: allowCustomer,
      });
      if (error) throw error;
      return res;
    },
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ["maintenance"] });
      toast.success(vars?.off ? t("maintenance.disabled", "Maintenance turned off") : t("maintenance.saved", "Maintenance settings saved"));
    },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Wrench className="h-4 w-4" />
          {t("maintenance.cardTitle", "Maintenance mode")}
          {data?.maintenance_on && (
            <Badge className="bg-amber-500/10 text-amber-600">{t("maintenance.on", "ON")}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-md border p-3">
          <div>
            <div className="text-sm font-medium">{t("maintenance.enableLabel", "Block users now")}</div>
            <div className="text-xs text-muted-foreground">
              {t("maintenance.enableHint", "Everyone except super admins will see your maintenance screen.")}
            </div>
          </div>
          <Switch checked={on} onCheckedChange={setOn} />
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">{t("maintenance.titleLabel", "Title")}</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("maintenance.title", "We'll be right back")} maxLength={80} />
          </div>
          <div>
            <Label className="text-xs">{t("maintenance.etaLabel", "Estimated end (optional)")}</Label>
            <Input type="datetime-local" value={eta} onChange={(e) => setEta(e.target.value)} />
          </div>
        </div>

        <div>
          <Label className="text-xs">{t("maintenance.messageLabel", "Message to users")}</Label>
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder={t("maintenance.message", "AquaPool is undergoing scheduled maintenance. Thanks for your patience.")}
          />
        </div>

        <div className="flex items-center justify-between rounded-md border p-3">
          <div>
            <div className="text-sm font-medium">{t("maintenance.allowCustomerLabel", "Keep customer portal accessible")}</div>
            <div className="text-xs text-muted-foreground">
              {t("maintenance.allowCustomerHint", "Only staff/admin pages will be blocked. Customers can still book and view memberships.")}
            </div>
          </div>
          <Switch checked={allowCustomer} onCheckedChange={setAllowCustomer} />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          {data?.maintenance_on && (
            <Button variant="outline" onClick={() => save.mutate({ off: true })} disabled={save.isPending}>
              <Power className="h-4 w-4 me-2" />
              {t("maintenance.turnOffBtn", "Turn off")}
            </Button>
          )}
          <Button onClick={() => save.mutate(undefined)} disabled={save.isPending}>
            {t("common.save", "Save")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
