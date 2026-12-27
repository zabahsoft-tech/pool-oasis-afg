import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { BrandLogo } from "@/components/BrandLogo";
import { Conversation, ConversationContent } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { MessageCircle, RotateCcw, History, Trash2 } from "lucide-react";
import { readAssistantStream, type ChatMessage } from "@/lib/help/assistant";
import {
  historyRequest,
  visitorCredential,
  displaySavedMessage,
  type SavedChat,
  type ChatRead,
} from "@/lib/help/history";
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
export function useAssistantStatus() {
  return useQuery({
    queryKey: ["help-assistant-status"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("help_assistant_status");
      if (error) throw error;
      return data as { enabled: boolean; chunks: number | null; updated_at: string | null };
    },
    staleTime: 15000,
    refetchInterval: 30000,
  });
}
export function HelpAssistant({ topic }: { topic?: string }) {
  const { user } = useAuth();
  return <HelpAssistantChat key={user?.id || "visitor"} topic={topic} />;
}
function HelpAssistantChat({ topic }: { topic?: string }) {
  const { t, i18n } = useTranslation();
  const { user, roles } = useAuth();
  const [open, setOpen] = useState(false);
  const settings = useAssistantStatus();
  const qc = useQueryClient();
  const [chatId, setChatId] = useState<string>();
  const [showHistory, setShowHistory] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [offset, setOffset] = useState(0);
  const ownerKey = user?.id || "visitor";
  const credential = useQuery({
    queryKey: ["help-chat-credential", ownerKey],
    enabled: open,
    queryFn: async () => (user ? null : await visitorCredential()),
  });
  const visitorToken = user ? undefined : credential.data || undefined;
  const authorized = !!user || !!visitorToken;
  const history = useQuery({
    queryKey: ["help-chat-list", ownerKey, offset],
    enabled: open && authorized,
    queryFn: () => historyRequest<{ chats: SavedChat[] }>({ action: "list", visitorToken, offset }),
    refetchOnWindowFocus: true,
  });
  const transcript = useQuery({
    queryKey: ["help-chat-read", ownerKey, chatId],
    enabled: open && authorized && !!chatId,
    queryFn: () => historyRequest<ChatRead>({ action: "read", id: chatId, visitorToken }),
    refetchInterval: (q) => (q.state.data?.active ? 3000 : false),
  });
  useEffect(() => {
    if (!chatId && history.data?.chats[0]) setChatId(history.data.chats[0].id);
  }, [history.data, chatId]);
  useEffect(() => {
    if (transcript.data && !busy.current)
      setMessages(transcript.data.messages.map(displaySavedMessage));
  }, [transcript.data]);
  useEffect(() => {
    setChatId(undefined);
    setMessages([]);
    setError("");
    control.current?.abort();
  }, [ownerKey]);
  const manage = useMutation({
    mutationFn: async (action: "create" | "delete") => {
      if (action === "delete") {
        await historyRequest({ action, id: chatId, visitorToken });
        return null;
      }
      return (
        await historyRequest<{ chat: SavedChat }>({
          action,
          visitorToken,
          lang: i18n.language === "ps" ? "ps" : i18n.language.startsWith("fa") ? "fa-AF" : "en",
        })
      ).chat;
    },
    onSuccess: (chat, action) => {
      if (action === "delete") {
        qc.setQueriesData<{ chats: SavedChat[] }>(
          { queryKey: ["help-chat-list", ownerKey] },
          (old) => (old ? { chats: old.chats.filter((c) => c.id !== chatId) } : old),
        );
        qc.removeQueries({ queryKey: ["help-chat-read", ownerKey, chatId] });
      }
      setChatId(chat?.id);
      setMessages([]);
      setInput("");
      setError("");
      setShowHistory(false);
      setConfirmDelete(false);
      setOffset(0);
      qc.invalidateQueries({ queryKey: ["help-chat-list", ownerKey] });
    },
    onError: () => setError("historyFailed"),
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"ready" | "submitted" | "streaming">("ready");
  const [error, setError] = useState("");
  const control = useRef<AbortController | null>(null);
  const busy = useRef(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => () => control.current?.abort(), []);
  useEffect(() => {
    if (open && status === "ready") textarea.current?.focus();
  }, [open, status]);
  async function send(text: string, retry?: number) {
    if (busy.current || !text.trim() || !authorized) return;
    busy.current = true;
    setError("");
    setInput("");
    setStatus("submitted");
    const controller = new AbortController();
    control.current = controller;
    let id = chatId;
    try {
      if (!id) {
        const created = await historyRequest<{ chat: SavedChat }>({
          action: "create",
          visitorToken,
          lang: i18n.language === "ps" ? "ps" : i18n.language.startsWith("fa") ? "fa-AF" : "en",
        });
        id = created.chat.id;
        setChatId(id);
      }
      const historyMessages = retry ? messages.filter((m) => (m.turn || 0) < retry) : messages;
      const at = historyMessages.length + 1;
      setMessages([
        ...historyMessages,
        { role: "user", parts: [{ type: "text", text }] },
        { role: "assistant", parts: [{ type: "text", text: "" }] },
      ]);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/help-assistant`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
          },
          body: JSON.stringify({
            lang: i18n.language === "ps" ? "ps" : i18n.language.startsWith("fa") ? "fa-AF" : "en",
            id,
            requestId: crypto.randomUUID(),
            question: text,
            visitorToken,
            retry,
          }),
          signal: controller.signal,
        },
      );
      await readAssistantStream(response, (event) => {
        if (event.type === "text") {
          setStatus("streaming");
          setMessages((prev) =>
            prev.map((m, i) =>
              i === at
                ? { ...m, parts: [{ type: "text", text: m.parts[0].text + event.text }] }
                : m,
            ),
          );
        }
        if (event.type === "sources")
          setMessages((prev) =>
            prev.map((m, i) => (i === at ? { ...m, sources: event.sources } : m)),
          );
      });
    } catch (e) {
      const code = controller.signal.aborted
        ? "stopped"
        : e instanceof Error
          ? e.message
          : "failed";
      setError(
        ["credits", "busy", "disabled", "filtered", "stopped", "duplicate"].includes(code)
          ? code
          : "failed",
      );
      setInput(text);
    } finally {
      busy.current = false;
      control.current = null;
      setStatus("ready");
      if (id) {
        try {
          const saved = await historyRequest<ChatRead>({ action: "read", id, visitorToken });
          setMessages(saved.messages.map(displaySavedMessage));
          qc.setQueryData(["help-chat-read", ownerKey, id], saved);
        } catch {
          setError("historyFailed");
        }
      }
      qc.invalidateQueries({ queryKey: ["help-chat-list", ownerKey] });
    }
  }
  async function older() {
    if (!chatId || !transcript.data?.messages.length) return;
    try {
      const data = await historyRequest<ChatRead>({
        action: "read",
        id: chatId,
        visitorToken,
        before: Math.min(...transcript.data.messages.map((m) => m.turn)),
      });
      qc.setQueryData(["help-chat-read", ownerKey, chatId], {
        ...transcript.data,
        messages: [...data.messages, ...transcript.data.messages],
        hasOlder: data.hasOlder,
      });
    } catch {
      setError("historyFailed");
    }
  }
  // Saved history remains accessible even while generation is disabled.
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 end-5 z-40 rounded-full shadow-lg gap-2"
      >
        <MessageCircle className="size-4" />
        {t("helpAI.open")}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          closeLabel={t("helpAI.close")}
          side={i18n.language === "en" ? "right" : "left"}
          className="w-full sm:max-w-[490px] p-0 flex flex-col h-dvh"
          dir={i18n.language === "en" ? "ltr" : "rtl"}
        >
          <header className="flex items-center gap-3 border-b p-5 pe-12">
            <BrandLogo size={38} />
            <div>
              <SheetTitle>{t("helpAI.title")}</SheetTitle>
              <SheetDescription>{t("helpAI.subtitle")}</SheetDescription>
            </div>
          </header>
          <div className="flex flex-wrap gap-2 border-b px-4 py-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowHistory((v) => !v)}
              disabled={status !== "ready"}
            >
              <History className="size-4 me-2" />
              {t("helpAI.history")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!chatId || status !== "ready" || transcript.data?.active}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4 me-2" />
              {t("helpAI.deleteChat")}
            </Button>
          </div>
          {(credential.isPending ||
            (authorized && history.isPending) ||
            (chatId && transcript.isPending)) && (
            <p role="status" className="px-5 py-3 text-sm">
              {t("helpAI.loadingHistory")}
            </p>
          )}
          {(credential.error || history.error || transcript.error) && (
            <div role="alert" className="px-5 py-3 text-sm">
              <p>{t("helpAI.historyFailed")}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  credential.refetch();
                  history.refetch();
                  transcript.refetch();
                }}
              >
                {t("help.retry")}
              </Button>
            </div>
          )}
          {showHistory ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-2">
              <h2 className="font-semibold">{t("helpAI.history")}</h2>
              {history.data?.chats.length === 0 && <p>{t("helpAI.emptyHistory")}</p>}
              {history.data?.chats.map((chat) => (
                <Button
                  key={chat.id}
                  variant="outline"
                  className="w-full h-auto text-start justify-start whitespace-normal py-3"
                  onClick={() => {
                    setChatId(chat.id);
                    setMessages([]);
                    setShowHistory(false);
                    setError("");
                  }}
                >
                  {chat.title || t("helpAI.newChat")}
                </Button>
              ))}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={offset === 0}
                  onClick={() => setOffset((v) => Math.max(0, v - 20))}
                >
                  {t("helpAI.previous")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={(history.data?.chats.length || 0) < 20}
                  onClick={() => setOffset((v) => v + 20)}
                >
                  {t("helpAI.next")}
                </Button>
              </div>
            </div>
          ) : (
            <Conversation className="min-h-0 flex-1">
              <ConversationContent className="p-5 gap-6">
                {transcript.data?.hasOlder && (
                  <Button variant="outline" onClick={older}>
                    {t("helpAI.older")}
                  </Button>
                )}
                {!messages.length && (
                  <div className="py-8">
                    <h2 className="text-2xl font-bold mb-3">{t("helpAI.welcome")}</h2>
                    <p className="text-muted-foreground leading-7 mb-6">{t("helpAI.intro")}</p>
                    <div className="space-y-2">
                      {[
                        ...(topic ? [t("helpAI.starter", { topic })] : []),
                        t("helpAI.starter1"),
                        t("helpAI.starter2"),
                        t("helpAI.starter3"),
                      ]
                        .slice(0, 3)
                        .map((q) => (
                          <Button
                            key={q}
                            variant="outline"
                            className="w-full h-auto py-3 whitespace-normal text-start justify-start"
                            disabled={status !== "ready"}
                            onClick={() => {
                              setInput(q);
                              textarea.current?.focus();
                            }}
                          >
                            {q}
                          </Button>
                        ))}
                    </div>
                  </div>
                )}
                {messages.map((m, i) => (
                  <Message key={i} from={m.role} className="w-full max-w-full">
                    <MessageContent
                      className={
                        m.role === "user"
                          ? "!bg-primary !text-primary-foreground rounded-xl p-3 w-fit ms-auto max-w-[90%]"
                          : "bg-transparent w-full leading-7"
                      }
                    >
                      {m.parts.map((p, j) =>
                        m.role === "assistant" ? (
                          <MessageResponse
                            key={j}
                            isAnimating={status === "streaming" && i === messages.length - 1}
                          >
                            {p.text}
                          </MessageResponse>
                        ) : (
                          <p key={j} className="whitespace-pre-wrap">
                            {p.text}
                          </p>
                        ),
                      )}
                      {m.role === "assistant" && m.savedStatus && m.savedStatus !== "complete" && (
                        <div className="mt-3 text-sm text-muted-foreground">
                          <p>
                            {t(
                              m.savedStatus === "pending"
                                ? "helpAI.pendingAnswer"
                                : "helpAI.incomplete",
                            )}
                          </p>
                          {m.savedStatus !== "pending" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={
                                status !== "ready" ||
                                !settings.data?.enabled ||
                                transcript.data?.active ||
                                m.turn !== Math.max(...messages.map(row=>row.turn||0))
                              }
                              onClick={() => {
                                const q = messages.find(
                                  (q) => q.role === "user" && q.turn === m.turn,
                                );
                                if (q) send(q.parts[0].text, m.turn);
                              }}
                            >
                              {t("help.retry")}
                            </Button>
                          )}
                        </div>
                      )}
                      {m.role === "assistant" && !!m.sources?.length && (
                        <div className="mt-4 border-t pt-3">
                          <p className="text-xs text-muted-foreground mb-2">
                            {t("helpAI.sources")}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {m.sources.map((s) => (
                              <Link
                                onClick={() => setOpen(false)}
                                to={s.path}
                                key={s.path}
                                className="text-xs rounded-lg border px-2 py-1 text-primary"
                              >
                                {s.title}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </MessageContent>
                  </Message>
                ))}
                {status === "submitted" && (
                  <div role="status">
                    <Shimmer>{t("helpAI.thinking")}</Shimmer>
                  </div>
                )}
              </ConversationContent>
            </Conversation>
          )}
          <footer className="border-t p-4 space-y-3 bg-background">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(`helpAI.${error}`)}
              </p>
            )}
            <PromptInput onSubmit={({ text }) => send(text)}>
              <PromptInputTextarea
                ref={textarea}
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label={t("helpAI.question")}
                placeholder={t("helpAI.placeholder")}
                maxLength={1000}
                disabled={
                  status !== "ready" ||
                  !settings.data?.enabled ||
                  !authorized ||
                  transcript.data?.active ||
                  !!transcript.error
                }
                className="min-h-20"
              />
              <PromptInputFooter className="justify-end">
                <span className="text-[10px] text-muted-foreground me-auto">
                  <bdi>{input.length}/1000</bdi>
                </span>
                <PromptInputSubmit
                  status={status}
                  aria-label={t(status === "ready" ? "helpAI.send" : "helpAI.stop")}
                  onStop={() => control.current?.abort()}
                  disabled={
                    status === "ready" &&
                    (!input.trim() ||
                      !authorized ||
                      !settings.data?.enabled ||
                      transcript.data?.active ||
                      !!transcript.error)
                  }
                />
              </PromptInputFooter>
            </PromptInput>
            <p className="text-[11px] text-muted-foreground leading-5">{t("helpAI.note")}</p>
            <p className="text-[11px] text-muted-foreground leading-5">
              {t(user ? "helpAI.accountHistory" : "helpAI.visitorHistory")}
            </p>
            {!user && (
              <p className="text-[11px] text-muted-foreground">{t("helpAI.contextNote")}</p>
            )}
            <div className="flex gap-3 items-center text-xs text-primary">
              <Link to="/contact">{t("help.contact")}</Link>
              {user && (
                <Link to={roles.includes("super_admin") ? "/admin/support" : "/app/support"}>
                  {t("help.support")}
                </Link>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="ms-auto"
                disabled={status !== "ready" || !authorized || manage.isPending}
                onClick={() => manage.mutate("create")}
              >
                <RotateCcw className="size-3" />
                {t("helpAI.newChat")}
              </Button>
            </div>
          </footer>
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("helpAI.deleteChat")}</AlertDialogTitle>
            <AlertDialogDescription>{t("helpAI.deleteNote")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("help.cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={manage.isPending} onClick={() => manage.mutate("delete")}>
              {t("help.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
