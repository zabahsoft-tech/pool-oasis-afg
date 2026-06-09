import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "tenant-logos";
const cache = new Map<string, { url: string; exp: number }>();

/**
 * Resolve a tenant logo storage path (e.g. "tenantId/logo.png") to a
 * displayable URL. Bucket is private, so we generate a signed URL with a
 * long expiry and cache it in memory + sessionStorage.
 */
export async function resolveLogoUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  if (/^https?:/i.test(path)) return path; // already a full URL
  const now = Date.now();
  const hit = cache.get(path);
  if (hit && hit.exp > now) return hit.url;

  // sessionStorage cache
  try {
    const raw = sessionStorage.getItem(`logo:${path}`);
    if (raw) {
      const parsed = JSON.parse(raw) as { url: string; exp: number };
      if (parsed.exp > now) {
        cache.set(path, parsed);
        return parsed.url;
      }
    }
  } catch {}

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 365);
  if (error || !data) return null;
  const entry = { url: data.signedUrl, exp: now + 1000 * 60 * 60 * 24 * 300 };
  cache.set(path, entry);
  try { sessionStorage.setItem(`logo:${path}`, JSON.stringify(entry)); } catch {}
  return entry.url;
}

export function useLogoUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!path) { setUrl(null); return; }
    resolveLogoUrl(path).then((u) => { if (!cancelled) setUrl(u); });
    return () => { cancelled = true; };
  }, [path]);
  return url;
}

export function logoStoragePath(tenantId: string, file: File): string {
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${tenantId}/logo-${Date.now()}.${ext}`;
}

export const TENANT_LOGO_BUCKET = BUCKET;
