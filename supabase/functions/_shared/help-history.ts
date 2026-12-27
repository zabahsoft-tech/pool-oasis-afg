import { createClient } from "npm:@supabase/supabase-js@2";
import { authenticatedCaller } from "./security.ts";
export const serviceClient = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
export async function hashCredential(token: string) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
export function ownsChat(
  chat: { owner_user_id: string | null; visitor_hash: string | null },
  identity: { userId: string | null; visitorHash: string | null },
) {
  return identity.userId
    ? chat.owner_user_id === identity.userId
    : !!identity.visitorHash &&
        chat.owner_user_id === null &&
        chat.visitor_hash === identity.visitorHash;
}
export async function chatIdentity(req: Request, token?: string) {
  const caller = await authenticatedCaller(req);
  if (req.headers.has("Authorization") && !caller) throw new Error("unauthorized");
  let admin = false;
  if (caller) {
    const { data, error } = await caller.client.rpc("is_super_admin");
    admin = !error && data === true;
  }
  return {
    userId: caller?.userId || null,
    visitorHash: caller ? null : token ? await hashCredential(token) : null,
    admin,
  };
}
export async function authorizedChat(
  client: ReturnType<typeof serviceClient>,
  id: string,
  identity: Awaited<ReturnType<typeof chatIdentity>>,
  adminRead = false,
) {
  if (adminRead && !identity.admin) throw new Error("forbidden");
  const { data, error } = await client
    .from("help_conversations")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data || (!adminRead && !ownsChat(data, identity))) throw new Error("not_found");
  return data;
}
export function contextMessages(
  rows: { role: string; body: string; status: string; privileged: boolean; turn: number }[],
  admin: boolean,
  currentTurn: number,
) {
  return rows
    .filter(
      (m) =>
        m.turn <= currentTurn &&
        (admin || !m.privileged) &&
        (m.role === "user" || m.status === "complete"),
    )
    .slice(-11)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.body }));
}
export function safeChatRows(
  rows: Record<string, unknown>[],
  admin: boolean,
  activeUntil: string | null,
) {
  return rows
    .filter((m) => admin || !m.privileged)
    .map((m) => ({
      ...m,
      status:
        m.status === "pending" && (!activeUntil || Date.parse(activeUntil) <= Date.now())
          ? "interrupted"
          : m.status,
    }));
}
