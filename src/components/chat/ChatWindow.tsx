import { appDate } from '@/lib/dates/calendar';
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { SupportMessage } from "@/lib/chat/useSupportChat";
import { AttachmentBubble } from "./AttachmentBubble";

interface Props {
  messages: SupportMessage[];
  mySide: "tenant_admin" | "super_admin";
  emptyHint?: string;
}

export function ChatWindow({ messages, mySide, emptyHint }: Props) {
  const { i18n } = useTranslation();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground p-8 text-center">
        {emptyHint ?? "No messages yet — say hi 👋"}
      </div>
    );
  }

  let lastDate = "";
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-2">
      {messages.map((m) => {
        const isMe = m.sender_role === mySide;
        const date = new Date(m.created_at);
        const day = appDate(date, i18n.language);
        const showSep = day !== lastDate;
        lastDate = day;
        return (
          <div key={m.id}>
            {showSep && (
              <div className="my-3 flex justify-center">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground bg-muted rounded-full px-3 py-1">
                  {day}
                </span>
              </div>
            )}
            <div className={cn("flex w-full", isMe ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-3 py-2 shadow-sm space-y-2",
                  isMe ? "bg-primary text-primary-foreground rounded-ee-sm"
                       : "bg-card border rounded-es-sm",
                )}
              >
                {m.attachment_url && m.attachment_type && (
                  <AttachmentBubble
                    path={m.attachment_url}
                    type={m.attachment_type}
                    name={m.attachment_name}
                    size={m.attachment_size}
                    durationMs={m.duration_ms}
                  />
                )}
                {m.body && <div className="whitespace-pre-wrap break-words text-sm">{m.body}</div>}
                <div className={cn("text-[10px] tabular-nums", isMe ? "text-primary-foreground/70" : "text-muted-foreground", "text-end")}>
                  {date.toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}
