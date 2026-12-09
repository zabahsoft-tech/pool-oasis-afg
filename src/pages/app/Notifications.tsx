import { appDateTime } from '@/lib/dates/calendar';
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bell, Settings as SettingsIcon, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { localizedNotification } from "@/lib/notificationText";

type Filter = "all" | "unread";

export default function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");

  const { data: items = [] } = useQuery({
    queryKey: ["notifications-page", filter],
    queryFn: async () => {
      let q = (supabase as any)
        .from("system_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (filter === "unread") q = q.is("read_at", null);
      const { data } = await q;
      return data ?? [];
    },
  });

  const unreadIds = useMemo(
    () => items.filter((i: any) => !i.read_at).map((i: any) => i.id),
    [items],
  );

  const markAll = useMutation({
    mutationFn: async () => {
      if (!unreadIds.length) return;
      await (supabase as any)
        .from("system_notifications")
        .update({ read_at: new Date().toISOString() })
        .in("id", unreadIds);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications-page"] });
      qc.invalidateQueries({ queryKey: ["system-notifications"] });
    },
    onError: () => toast.error(t("feedback.notifications.updateError")),
  });

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Bell className="h-5 w-5" /> {t("notifications.title", "Notifications")}
        </h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/app/settings/notifications">
              <SettingsIcon className="h-4 w-4 me-1" />
              {t("notifications.settings", "Settings")}
            </Link>
          </Button>
          <Button
            size="sm"
            disabled={!unreadIds.length || markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            <CheckCheck className="h-4 w-4 me-1" />
            {t("notifications.markAllRead", "Mark all read")}
          </Button>
        </div>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList>
          <TabsTrigger value="all">{t("notifications.all", "All")}</TabsTrigger>
          <TabsTrigger value="unread">
            {t("notifications.unread", "Unread")}
            {unreadIds.length > 0 && (
              <Badge variant="secondary" className="ms-2">{unreadIds.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm text-muted-foreground">
            {items.length} {t("notifications.items", "items")}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {t("notifications.empty", "No notifications")}
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((n: any) => {
                const text = localizedNotification(n);
                const inner = (
                  <div className="flex items-start gap-3 p-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="font-medium text-sm">{text.title}</div>
                        <Badge variant="outline" className="text-[10px]">
                          {t(`notifications.kind.${n.kind}`, { defaultValue: n.kind }) as string}
                        </Badge>
                        {!n.read_at && (
                          <span className="h-2 w-2 rounded-full bg-primary" />
                        )}
                      </div>
                      {text.body && (
                        <div className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">
                          {text.body}
                        </div>
                      )}
                      <div className="text-[10px] text-muted-foreground mt-1">
                        {appDateTime(new Date(n.created_at), i18n.language)}
                      </div>
                    </div>
                  </div>
                );
                return (
                  <li key={n.id} className="hover:bg-accent/40">
                    {n.link ? <Link to={n.link}>{inner}</Link> : inner}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
