import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { historyRequest, type SavedChat, type ChatRead } from "@/lib/help/history";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { MessageResponse } from "@/components/ai-elements/message";
import { sourceSchema } from "@/lib/help/assistant";
import { Link } from "react-router-dom";
export function AssistantChatReview() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const [id, setId] = useState<string>();
  const [confirm, setConfirm] = useState(false);
  const search = params.get("chatSearch") || "",
    lang = params.get("chatLang") || "all",
    offset = Math.max(0, Number(params.get("chatPage") || 0) || 0) * 20;
  const change = (key: string, value: string) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.set(key, value);
        if (key !== "chatPage") next.delete("chatPage");
        return next;
      },
      { replace: true },
    );
  const list = useQuery({
    queryKey: ["help-admin-chats", search, lang, offset],
    queryFn: () =>
      historyRequest<{ chats: SavedChat[] }>({
        action: "list",
        admin: true,
        search,
        filterLang: lang === "all" ? undefined : lang,
        offset,
      }),
  });
  const read = useQuery({
    queryKey: ["help-admin-chat", id],
    enabled: !!id,
    queryFn: () => historyRequest<ChatRead>({ action: "read", admin: true, id }),
    refetchInterval: (q) => (q.state.data?.active ? 3000 : false),
  });
  const remove = useMutation({
    mutationFn: () => historyRequest({ action: "delete", admin: true, id }),
    onSuccess: () => {
      setId(undefined);
      setConfirm(false);
      qc.invalidateQueries({ queryKey: ["help-admin-chats"] });
    },
  });
  const older = useMutation({
    mutationFn: () =>
      historyRequest<ChatRead>({
        action: "read",
        admin: true,
        id,
        before: Math.min(...(read.data?.messages.map((m) => m.turn) || [1])),
      }),
    onSuccess: (data) =>
      qc.setQueryData(["help-admin-chat", id], {
        ...read.data,
        messages: [...data.messages, ...(read.data?.messages || [])],
        hasOlder: data.hasOlder,
      }),
  });
  return (
    <section
      className="border rounded-xl p-5 space-y-4"
      dir={i18n.language === "en" ? "ltr" : "rtl"}
    >
      <h2 className="text-xl font-semibold">{t("helpAI.adminChats")}</h2>
      <p className="text-sm text-muted-foreground">{t("helpAI.adminChatsNote")}</p>
      <div className="flex flex-wrap gap-3">
        <Input
          className="max-w-md"
          aria-label={t("helpAI.searchChats")}
          placeholder={t("helpAI.searchChats")}
          value={search}
          onChange={(e) => change("chatSearch", e.target.value)}
        />
        <Select value={lang} onValueChange={(v) => change("chatLang", v)}>
          <SelectTrigger className="w-40" aria-label={t("helpAI.chatLanguage")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("helpAI.allLanguages")}</SelectItem>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="fa-AF">دری</SelectItem>
            <SelectItem value="ps">پښتو</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {list.isPending && <p role="status">{t("helpAI.loadingHistory")}</p>}
      {(list.error || read.error || remove.error || older.error) && (
        <div role="alert">
          <p>{t("helpAI.historyFailed")}</p>
          <Button
            variant="outline"
            onClick={() => {
              list.refetch();
              if (id) read.refetch();
            }}
          >
            {t("help.retry")}
          </Button>
        </div>
      )}
      <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-4">
        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {list.data?.chats.length === 0 && <p>{t("helpAI.emptyHistory")}</p>}
          {list.data?.chats.map((c) => (
            <button
              key={c.id}
              onClick={() => setId(c.id)}
              className={`w-full text-start border rounded-lg p-3 ${c.id === id ? "bg-muted" : ""}`}
            >
              <span className="block text-sm font-medium break-words">
                {c.title || t("helpAI.newChat")}
              </span>
              <span className="block text-xs text-muted-foreground mt-2">
                {t(c.owner_kind === "account" ? "helpAI.account" : "helpAI.visitor")} ·{" "}
                <bdi>{c.lang}</bdi> ·{" "}
                <bdi>{new Date(c.updated_at).toLocaleString(i18n.language)}</bdi>
              </span>
            </button>
          ))}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={!offset}
              onClick={() => change("chatPage", String(offset / 20 - 1))}
            >
              {t("helpAI.previous")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={(list.data?.chats.length || 0) < 20}
              onClick={() => change("chatPage", String(offset / 20 + 1))}
            >
              {t("helpAI.next")}
            </Button>
          </div>
        </div>
        <div className="min-w-0 space-y-4 max-h-[700px] overflow-y-auto">
          {read.isFetching && <p role="status">{t("helpAI.loadingHistory")}</p>}
          {read.data && (
            <>
              <Button variant="destructive" size="sm" onClick={() => setConfirm(true)}>
                {t("helpAI.deleteChat")}
              </Button>
              {read.data.hasOlder && (
                <Button variant="outline" onClick={() => older.mutate()} disabled={older.isPending}>
                  {t("helpAI.older")}
                </Button>
              )}
              {read.data.messages.map((m) => (
                <article key={m.id} className="border rounded-xl p-4 break-words">
                  <h3 className="text-xs text-muted-foreground mb-2">
                    {t(m.role === "user" ? "helpAI.question" : "helpAI.title")}
                  </h3>
                  <MessageResponse>{m.body}</MessageResponse>
                  {m.status !== "complete" && (
                    <p className="text-sm text-muted-foreground">
                      {t(m.status === "pending" ? "helpAI.pendingAnswer" : "helpAI.incomplete")}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 mt-3">
                    {Array.isArray(m.sources) &&
                      m.sources.flatMap((source) => {
                        const result = sourceSchema.safeParse(source);
                        return result.success
                          ? [
                              <Link
                                key={result.data.path}
                                to={result.data.path}
                                className="text-sm text-primary underline"
                              >
                                {result.data.title}
                              </Link>,
                            ]
                          : [];
                      })}
                  </div>
                </article>
              ))}
            </>
          )}
        </div>
      </div>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("helpAI.deleteChat")}</AlertDialogTitle>
            <AlertDialogDescription>{t("helpAI.deleteNote")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("help.cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={remove.isPending} onClick={() => remove.mutate()}>
              {t("help.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
