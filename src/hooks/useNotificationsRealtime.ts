import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { useTranslation } from "react-i18next";
import { localizedNotification } from "@/lib/notificationText";

export function useNotificationsRealtime() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("system-notifications-rt")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "system_notifications" },
        (payload) => {
          const n = payload.new as any;
          const text = localizedNotification(n);
          toast(text.title, {
            description: text.body || undefined,
            action: n.link
              ? { label: t("feedback.notifications.open"), onClick: () => nav(n.link) }
              : undefined,
          });
          qc.invalidateQueries({ queryKey: ["system-notifications"] });
          qc.invalidateQueries({ queryKey: ["notifications-page"] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, qc, nav, t]);
}
