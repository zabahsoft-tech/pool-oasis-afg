import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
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
import { MessageCircle, RotateCcw } from "lucide-react";
import { conversationPayload, readAssistantStream, type ChatMessage } from "@/lib/help/assistant";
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
  const { t, i18n } = useTranslation();
  const { user, roles } = useAuth();
  const settings = useAssistantStatus();
  const [open, setOpen] = useState(false);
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
  async function send(text: string) {
    if (busy.current || !text.trim()) return;
    if (messages.length >= 12) {
      setError("limit");
      return;
    }
    const history = [
      ...messages,
      { role: "user" as const, parts: [{ type: "text" as const, text: text.trim() }] },
    ];
    const at = history.length;
    busy.current = true;
    setError("");
    setInput("");
    setStatus("submitted");
    setMessages([...history, { role: "assistant", parts: [{ type: "text", text: "" }] }]);
    const controller = new AbortController();
    control.current = controller;
    try {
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
            messages: conversationPayload(history),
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
        if (event.type === "error" && event.error === "filtered") setMessages(history);
      });
    } catch (e) {
      const code = controller.signal.aborted
        ? "stopped"
        : e instanceof Error
          ? e.message
          : "failed";
      setError(
        ["credits", "busy", "disabled", "filtered", "limit", "stopped"].includes(code)
          ? code
          : "failed",
      );
      // Failed/partial generations aren't treated as verified assistant context.
      if (code === "stopped") {
        setMessages((prev) =>
          prev.at(-1)?.parts.some((p) => p.text) ? prev : history.slice(0, -1),
        );
      } else {
        setMessages(history.slice(0, -1));
        setInput(text);
      }
    } finally {
      busy.current = false;
      control.current = null;
      setStatus("ready");
    }
  }
  if (!settings.data?.enabled && !open) return null;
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
          <Conversation className="min-h-0 flex-1">
            <ConversationContent className="p-5 gap-6">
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
                    {m.role === "assistant" && !!m.sources?.length && (
                      <div className="mt-4 border-t pt-3">
                        <p className="text-xs text-muted-foreground mb-2">{t("helpAI.sources")}</p>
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
                disabled={status !== "ready" || !settings.data?.enabled}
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
                    (!input.trim() || messages.length >= 12 || !settings.data?.enabled)
                  }
                />
              </PromptInputFooter>
            </PromptInput>
            <p className="text-[11px] text-muted-foreground leading-5">{t("helpAI.note")}</p>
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
                disabled={status !== "ready"}
                onClick={() => {
                  setMessages([]);
                  setError("");
                  setInput("");
                  textarea.current?.focus();
                }}
              >
                <RotateCcw className="size-3" />
                {t("helpAI.newChat")}
              </Button>
            </div>
          </footer>
        </SheetContent>
      </Sheet>
    </>
  );
}
