import { appDateTime } from '@/lib/dates/calendar';
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Bell, Pin, AlertTriangle } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { localizedNotification } from "@/lib/notificationText";

interface BellItem {
  id: string;
  kind: "announcement" | "system";
  title: string;
  body?: string | null;
  date: string;
  pinned?: boolean;
  link?: string | null;
  read: boolean;
  systemKind?: string;
}

export function NotificationsBell() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: anns = [] } = useQuery({
    queryKey: ["announcements", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("announcements")
        .select("*")
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .order("pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(20);
      return data ?? [];
    },
    enabled: !!user,
    refetchInterval: 60_000,
  });

  const { data: reads = [] } = useQuery({
    queryKey: ["ann-reads", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("announcement_reads")
        .select("announcement_id")
        .eq("user_id", user!.id);
      return (data ?? []).map((r: any) => r.announcement_id as string);
    },
    enabled: !!user,
  });

  const { data: sys = [] } = useQuery({
    queryKey: ["system-notifications", user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("system_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      return data ?? [];
    },
    enabled: !!user,
    refetchInterval: 60_000,
  });

  const items: BellItem[] = [
    ...anns.map((a: any) => ({
      id: "a-" + a.id,
      kind: "announcement" as const,
      title: a.title,
      body: a.body,
      date: a.published_at,
      pinned: a.pinned,
      read: reads.includes(a.id),
      _origId: a.id,
    })),
    ...sys.map((n: any) => ({
      id: "s-" + n.id,
      kind: "system" as const,
      title: n.title,
      body: n.body,
      date: n.created_at,
      link: n.link,
      systemKind: n.kind,
      read: !!n.read_at,
      _origId: n.id,
    })),
  ].sort((a: any, b: any) =>
    (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  const unread = items.filter((i) => !i.read);

  const markAll = useMutation({
    mutationFn: async () => {
      const annRows = anns
        .filter((a: any) => !reads.includes(a.id))
        .map((a: any) => ({ user_id: user!.id, announcement_id: a.id }));
      if (annRows.length > 0) await supabase.from("announcement_reads").insert(annRows);
      const unreadSys = sys.filter((n: any) => !n.read_at).map((n: any) => n.id);
      if (unreadSys.length > 0) {
        await (supabase as any)
          .from("system_notifications")
          .update({ read_at: new Date().toISOString() })
          .in("id", unreadSys);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ann-reads"] });
      qc.invalidateQueries({ queryKey: ["system-notifications"] });
    },
    onError: () => toast.error(t("feedback.notifications.updateError")),
  });

  useEffect(() => {
    if (open && unread.length > 0) markAll.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={t("notifications.title")}>
          <Bell className="h-4 w-4" />
          {unread.length > 0 && (
            <span className="absolute top-1 end-1 h-4 min-w-4 rounded-full bg-rose-500 px-1 text-[10px] text-white flex items-center justify-center">
              {unread.length}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>{t("announcements.title")}</span>
          <Link to="/app/settings/notifications" onClick={() => setOpen(false)} className="text-xs text-muted-foreground hover:underline">
            {t("notifications.settings", "Settings")}
          </Link>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <div className="p-4 text-sm text-muted-foreground text-center">{t("feedback.notifications.empty")}</div>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {items.map((it) => {
              const text = it.kind === "system"
                ? localizedNotification({ kind: it.systemKind, title: it.title, body: it.body })
                : { title: it.title, body: it.body ?? "" };
              const inner = (
                <div className="flex items-start gap-2">
                  {it.pinned && <Pin className="h-3 w-3 mt-1 text-amber-600" />}
                  {it.kind === "system" && <AlertTriangle className="h-3 w-3 mt-1 text-orange-500" />}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{text.title}</div>
                    {text.body && <div className="text-xs text-muted-foreground whitespace-pre-wrap">{text.body}</div>}
                    <div className="text-[10px] text-muted-foreground mt-1">
                      {appDateTime(new Date(it.date), i18n.language)}
                    </div>
                  </div>
                  {!it.read && (
                    <Badge variant="default" className="text-[10px]">{t("announcements.new")}</Badge>
                  )}
                </div>
              );
              return (
                <li key={it.id} className="px-3 py-2 border-b last:border-0">
                  {it.link ? (
                    <Link to={it.link} onClick={() => setOpen(false)} className="block hover:bg-accent -mx-3 px-3 py-1 rounded">
                      {inner}
                    </Link>
                  ) : inner}
                </li>
              );
            })}
          </ul>
        )}
        <DropdownMenuSeparator />
        <Link
          to="/app/notifications"
          onClick={() => setOpen(false)}
          className="block text-center text-xs py-2 text-primary hover:underline"
        >
          {t("notifications.viewAll", "View all")}
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
