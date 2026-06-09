import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Bell, Pin } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";

export function NotificationsBell() {
  const { t } = useTranslation();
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

  const unread = anns.filter((a: any) => !reads.includes(a.id));

  const markAll = useMutation({
    mutationFn: async () => {
      const rows = unread.map((a: any) => ({ user_id: user!.id, announcement_id: a.id }));
      if (rows.length === 0) return;
      await supabase.from("announcement_reads").insert(rows);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ann-reads"] }),
  });

  useEffect(() => {
    if (open && unread.length > 0) markAll.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-4 w-4" />
          {unread.length > 0 && (
            <span className="absolute top-1 end-1 h-4 min-w-4 rounded-full bg-rose-500 px-1 text-[10px] text-white flex items-center justify-center">
              {unread.length}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>{t("announcements.title")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {anns.length === 0 ? (
          <div className="p-4 text-sm text-muted-foreground text-center">—</div>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {anns.map((a: any) => (
              <li key={a.id} className="px-3 py-2 border-b last:border-0">
                <div className="flex items-start gap-2">
                  {a.pinned && <Pin className="h-3 w-3 mt-1 text-amber-600" />}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{a.title}</div>
                    {a.body && <div className="text-xs text-muted-foreground whitespace-pre-wrap">{a.body}</div>}
                    <div className="text-[10px] text-muted-foreground mt-1">
                      {new Date(a.published_at).toLocaleString()}
                    </div>
                  </div>
                  {!reads.includes(a.id) && (
                    <Badge variant="default" className="text-[10px]">{t("announcements.new")}</Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
