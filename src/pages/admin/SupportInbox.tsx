import { appDateTime } from '@/lib/dates/calendar';
import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSuperAdminThreads, useSupportThreadView } from "@/lib/chat/useSupportChat";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { Inbox, Archive, ArchiveRestore, Trash2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function SupportInbox() {
  const { t, i18n } = useTranslation();
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  const { threads, refetch } = useSuperAdminThreads(showArchived);
  const filtered = useMemo(
    () => threads.filter((th) => !search || (th.tenant_name ?? "").toLowerCase().includes(search.toLowerCase())),
    [threads, search],
  );
  const active = filtered.find((th) => th.id === activeId) ?? null;
  const { messages, thread: activeThread } = useSupportThreadView(active?.id ?? null, "super");

  const archive = async (id: string, archived: boolean) => {
    const { error } = await supabase.from("support_threads")
      .update({ status: archived ? "archived" : "open" }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success(archived ? t("support.archived") : t("support.unarchived")); refetch(); }
  };

  const clearHistory = async (id: string) => {
    const { error } = await (supabase.rpc as any)("clear_support_thread", { _thread_id: id });
    if (error) toast.error(error.message);
    else { toast.success(t("support.cleared")); refetch(); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Inbox className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-semibold">{t("support.inboxTitle")}</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(260px,320px)_minmax(0,1fr)] md:h-[calc(100vh-220px)] md:min-h-[480px]">
        <Card className="flex max-h-[420px] flex-col overflow-hidden md:max-h-none">
          <div className="p-3 border-b space-y-2">
            <div className="relative">
              <Search className="absolute start-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder={t("support.searchPools")} className="ps-8 h-9" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Switch id="archived" checked={showArchived} onCheckedChange={setShowArchived} />
              <Label htmlFor="archived" className="text-xs">{t("support.showArchived")}</Label>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">{t("support.noThreads")}</div>
            ) : filtered.map((th) => (
              <button key={th.id} onClick={() => setActiveId(th.id)}
                className={cn(
                  "w-full text-start p-3 border-b hover:bg-accent transition-colors flex flex-col gap-1",
                  activeId === th.id && "bg-accent",
                )}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{th.tenant_name ?? "—"}</span>
                  {th.unread_super > 0 && (
                    <Badge variant="default" className="h-5 px-1.5 text-[10px]">{th.unread_super}</Badge>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground truncate">{th.last_message_preview ?? t("support.noMessages")}</span>
                  {th.status === "archived" && <Badge variant="outline" className="text-[10px]">{t("support.archivedStatus")}</Badge>}
                </div>
                {th.last_message_at && (
                  <span className="text-[10px] text-muted-foreground"><bdi dir="ltr">{appDateTime(new Date(th.last_message_at), i18n.language)}</bdi></span>
                )}
              </button>
            ))}
          </div>
        </Card>

        <Card className="flex min-h-[420px] flex-col overflow-hidden md:min-h-0">
          {!active ? (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">{t("support.selectThread")}</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{active.tenant_name}</div>
                  <div className="text-xs text-muted-foreground">{active.status === "archived" ? t("support.archivedStatus") : t("support.openStatus")}</div>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => archive(active.id, active.status !== "archived")}>
                    {active.status === "archived"
                      ? <><ArchiveRestore className="h-4 w-4 me-1" />{t("support.unarchive")}</>
                      : <><Archive className="h-4 w-4 me-1" />{t("support.archive")}</>}
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="ghost" className="text-destructive">
                        <Trash2 className="h-4 w-4 me-1" />{t("support.clear")}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("support.clearConfirmTitle")}</AlertDialogTitle>
                        <AlertDialogDescription>{t("support.clearConfirmBody")}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => clearHistory(active.id)}>{t("support.clear")}</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
              <ChatWindow messages={messages} mySide="super_admin" emptyHint={t("support.emptySuper")} />
              <ChatComposer threadId={active.id} tenantId={active.tenant_id} senderRole="super_admin"
                disabled={(activeThread?.status ?? active.status) === "archived"} />
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
