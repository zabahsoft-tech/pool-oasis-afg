import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

const KINDS = [
  "low_stock",
  "membership_expiring",
  "shift_variance",
  "sale_completed",
  "cashbox_closed",
  "support_message",
  "announcement",
] as const;

type Kind = (typeof KINDS)[number];
type Channel = "inapp" | "telegram";

export function PreferencesMatrix() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: prefs = [] } = useQuery({
    queryKey: ["notification-prefs", user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user!.id);
      return data ?? [];
    },
    enabled: !!user,
  });

  const valueOf = (kind: Kind, channel: Channel) => {
    const p = prefs.find((x: any) => x.kind === kind && x.channel === channel);
    return p ? p.enabled : true;
  };

  const toggle = useMutation({
    mutationFn: async (v: { kind: Kind; channel: Channel; enabled: boolean }) => {
      await (supabase as any).from("notification_preferences").upsert(
        {
          user_id: user!.id,
          kind: v.kind,
          channel: v.channel,
          enabled: v.enabled,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,kind,channel" },
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notification-prefs"] }),
    onError: () => toast.error(t("feedback.notifications.preferenceError")),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {t("notifications.prefs.title", "Per-event preferences")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-muted-foreground">
                <th className="py-2">{t("notifications.prefs.event", "Event")}</th>
                <th className="py-2 text-center w-24">{t("notifications.prefs.inapp", "In-app")}</th>
                <th className="py-2 text-center w-24">{t("notifications.prefs.telegram", "Telegram")}</th>
              </tr>
            </thead>
            <tbody>
              {KINDS.map((k) => (
                <tr key={k} className="border-t">
                  <td className="py-2">{t(`notifications.kind.${k}`, { defaultValue: k }) as string}</td>
                  {(["inapp", "telegram"] as Channel[]).map((c) => (
                    <td key={c} className="py-2 text-center">
                      <Switch
                        checked={valueOf(k, c)}
                        onCheckedChange={(enabled) =>
                          toggle.mutate({ kind: k, channel: c, enabled })
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
