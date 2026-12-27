import { z } from "zod";
export const sourceSchema = z.object({
  path: z.string().regex(/^\/docs\/[a-z0-9/#-]+$/),
  title: z.string(),
});
export const assistantEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("sources"), sources: z.array(sourceSchema) }),
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("error"), error: z.string() }),
  z.object({ type: z.literal("done") }),
]);
export type HelpSource = z.infer<typeof sourceSchema>;
export type ChatMessage = {
  role: "user" | "assistant";
  parts: { type: "text"; text: string }[];
  sources?: HelpSource[];
  savedStatus?: "pending" | "complete" | "interrupted" | "failed";
  turn?: number;
};
export function conversationPayload(messages: ChatMessage[]) {
  // Never silently omit previous turns. Start a new chat when the session cap is reached.
  if (messages.length > 12) throw new Error("limit");
  return messages.map((m) => ({ role: m.role, content: m.parts.map((p) => p.text).join("") }));
}
export async function readAssistantStream(
  response: Response,
  receive: (event: z.infer<typeof assistantEvent>) => void,
) {
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "failed");
  }
  if (!response.body) throw new Error("failed");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "",
    done = false;
  const accept = (line: string) => {
    if (!line.trim()) return;
    const event = assistantEvent.parse(JSON.parse(line));
    receive(event);
    if (event.type === "error") throw new Error(event.error);
    if (event.type === "done") done = true;
  };
  try {
    for (;;) {
      const next = await reader.read();
      pending += decoder.decode(next.value, { stream: !next.done });
      const lines = pending.split("\n");
      pending = lines.pop() || "";
      lines.forEach(accept);
      if (next.done) break;
    }
    if (pending) accept(pending);
    if (!done) throw new Error("failed");
  } finally {
    reader.releaseLock();
  }
}
