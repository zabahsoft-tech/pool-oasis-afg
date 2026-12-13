export type DocumentAiMessage = { role: "user" | "assistant"; content: string };

// Match docs-ai/input.ts without limiting the conversation displayed in the editor.
const MAX_HISTORY_MESSAGES = 20;
const MAX_HISTORY_CONTENT = 12000;
const TRUNCATED = "\n[Earlier reply shortened; the current template is provided separately.]";

export function documentAiRequestHistory(history: readonly DocumentAiMessage[]): DocumentAiMessage[] {
  return history.slice(-MAX_HISTORY_MESSAGES).map(({ role, content }) => ({
    role,
    content: content.length > MAX_HISTORY_CONTENT
      ? content.slice(0, MAX_HISTORY_CONTENT - TRUNCATED.length) + TRUNCATED
      : content,
  }));
}