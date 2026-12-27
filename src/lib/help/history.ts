import { supabase } from "@/integrations/supabase/client";
import { sourceSchema, type ChatMessage } from "./assistant";
export type SavedChat = {
  id: string;
  title: string;
  lang: string;
  updated_at: string;
  owner_kind?: "visitor" | "account";
};
export type SavedMessage = {
  id: string;
  turn: number;
  role: "user" | "assistant";
  body: string;
  sources: unknown;
  status: "pending" | "complete" | "interrupted" | "failed";
  error_code?: string;
};
export type ChatRead = {
  chat: SavedChat;
  messages: SavedMessage[];
  hasOlder: boolean;
  active: boolean;
};
const key = "zpool-help-visitor-v1";
let issuing: Promise<string> | null = null;
export async function historyRequest<T>(body: Record<string, unknown>): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/help-history`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "failed");
  return result;
}
export async function visitorCredential() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(key);
  } catch {
    throw new Error("storage");
  }
  if (stored && /^[a-f0-9]{64}$/.test(stored)) return stored;
  if (!issuing)
    issuing = historyRequest<{ visitorToken: string }>({ action: "bootstrap" })
      .then((result) => {
        if (!result.visitorToken) throw new Error("unauthorized");
        try {
          localStorage.setItem(key, result.visitorToken);
        } catch {
          throw new Error("storage");
        }
        return result.visitorToken;
      })
      .finally(() => {
        issuing = null;
      });
  return issuing;
}
export function displaySavedMessage(m: SavedMessage): ChatMessage {
  return {
    role: m.role,
    parts: [{ type: "text", text: m.body }],
    sources: Array.isArray(m.sources)
      ? m.sources.flatMap((s) => {
          const result = sourceSchema.safeParse(s);
          return result.success ? [result.data] : [];
        })
      : [],
    savedStatus: m.status,
    turn: m.turn,
  };
}
