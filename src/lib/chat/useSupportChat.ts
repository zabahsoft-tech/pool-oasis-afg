import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";

export type SupportMessage = {
  id: string;
  thread_id: string;
  tenant_id: string;
  sender_user_id: string;
  sender_role: "tenant_admin" | "super_admin";
  body: string | null;
  attachment_url: string | null;
  attachment_type: "image" | "file" | "voice" | null;
  attachment_name: string | null;
  attachment_size: number | null;
  duration_ms: number | null;
  created_at: string;
};

export type SupportThread = {
  id: string;
  tenant_id: string;
  status: "open" | "archived";
  last_message_at: string | null;
  last_message_preview: string | null;
  unread_tenant: number;
  unread_super: number;
};

/** Tenant-side: ensure & subscribe to this pool's thread. */
export function useTenantSupport() {
  const { tenant, roles } = useAuth();
  const isTenantAdmin = roles.includes("tenant_admin");
  const [thread, setThread] = useState<SupportThread | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tenant?.id || !isTenantAdmin) { setLoading(false); return; }
    let cancelled = false;

    (async () => {
      const { data: tid } = await (supabase.rpc as any)("ensure_support_thread", { _tenant_id: tenant.id });
      if (!tid || cancelled) return;
      const { data: th } = await supabase.from("support_threads").select("*").eq("id", tid).maybeSingle();
      const { data: msgs } = await supabase
        .from("support_messages").select("*").eq("thread_id", tid).order("created_at", { ascending: true });
      if (cancelled) return;
      setThread((th as any) ?? null);
      setMessages((msgs as any) ?? []);
      setLoading(false);
      await (supabase.rpc as any)("mark_support_read", { _thread_id: tid });
    })();

    return () => { cancelled = true; };
  }, [tenant?.id, isTenantAdmin]);

  useSupportRealtime(thread?.id, setMessages, setThread, "tenant");

  return { thread, messages, loading, isTenantAdmin };
}

/** Super-admin side: fetch a list of threads + open one. */
export function useSuperAdminThreads(includeArchived: boolean) {
  const [threads, setThreads] = useState<(SupportThread & { tenant_name: string | null })[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    let q = supabase
      .from("support_threads")
      .select("*, tenants(name)")
      .order("last_message_at", { ascending: false, nullsFirst: false });
    if (!includeArchived) q = q.eq("status", "open");
    const { data } = await q;
    setThreads(((data as any) ?? []).map((r: any) => ({ ...r, tenant_name: r.tenants?.name ?? null })));
    setLoading(false);
  }, [includeArchived]);

  useEffect(() => { refetch(); }, [refetch]);

  // Realtime: any change to threads refresh the list.
  useEffect(() => {
    const ch = supabase
      .channel("support_threads_admin")
      .on("postgres_changes", { event: "*", schema: "public", table: "support_threads" }, () => refetch())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages" }, () => refetch())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [refetch]);

  return { threads, loading, refetch };
}

export function useSupportThreadView(threadId: string | null, side: "tenant" | "super") {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [thread, setThread] = useState<SupportThread | null>(null);

  useEffect(() => {
    if (!threadId) { setMessages([]); setThread(null); return; }
    let cancelled = false;
    (async () => {
      const { data: th } = await supabase.from("support_threads").select("*").eq("id", threadId).maybeSingle();
      const { data: msgs } = await supabase
        .from("support_messages").select("*").eq("thread_id", threadId).order("created_at", { ascending: true });
      if (cancelled) return;
      setThread((th as any) ?? null);
      setMessages((msgs as any) ?? []);
      await (supabase.rpc as any)("mark_support_read", { _thread_id: threadId });
    })();
    return () => { cancelled = true; };
  }, [threadId]);

  useSupportRealtime(threadId, setMessages, setThread, side);

  return { messages, thread };
}

function useSupportRealtime(
  threadId: string | null | undefined,
  setMessages: React.Dispatch<React.SetStateAction<SupportMessage[]>>,
  setThread: React.Dispatch<React.SetStateAction<SupportThread | null>>,
  side: "tenant" | "super",
) {
  const sideRef = useRef(side); sideRef.current = side;
  useEffect(() => {
    if (!threadId) return;
    const ch = supabase
      .channel(`support_thread_${threadId}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "support_messages", filter: `thread_id=eq.${threadId}` },
        (payload) => {
          const m = payload.new as SupportMessage;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          // Auto-mark read since the window is open.
          (supabase.rpc as any)("mark_support_read", { _thread_id: threadId });
        })
      .on("postgres_changes",
        { event: "UPDATE", schema: "public", table: "support_threads", filter: `id=eq.${threadId}` },
        (payload) => setThread(payload.new as any))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [threadId, setMessages, setThread]);
}

export async function sendSupportMessage(opts: {
  threadId: string; tenantId: string; senderRole: "tenant_admin" | "super_admin";
  body?: string; attachment?: { url: string; type: "image" | "file" | "voice"; name: string; size: number; durationMs?: number };
}) {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) throw new Error("not_authenticated");
  const { error } = await supabase.from("support_messages").insert({
    thread_id: opts.threadId,
    tenant_id: opts.tenantId,
    sender_user_id: userId,
    sender_role: opts.senderRole,
    body: opts.body ?? null,
    attachment_url: opts.attachment?.url ?? null,
    attachment_type: opts.attachment?.type ?? null,
    attachment_name: opts.attachment?.name ?? null,
    attachment_size: opts.attachment?.size ?? null,
    duration_ms: opts.attachment?.durationMs ?? null,
  } as any);
  if (error) throw error;
}

export async function uploadSupportAttachment(
  tenantId: string, threadId: string, file: Blob, filename: string
): Promise<{ path: string; size: number }> {
  const ext = filename.includes(".") ? filename.split(".").pop() : "bin";
  const key = `${tenantId}/${threadId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("support-attachments").upload(key, file, {
    contentType: (file as any).type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw error;
  return { path: key, size: (file as any).size ?? 0 };
}

/** Create a fresh signed URL (1h) for a stored path. */
export async function signedAttachmentUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from("support-attachments").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}
