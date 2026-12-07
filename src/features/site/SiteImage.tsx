import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const SITE_MEDIA_BUCKET = "tenant-site-media";
const cache = new Map<string, string>();

/** Resolve "media:<path>" references (editor) or plain URLs (public, already signed). */
export function useSiteMedia(value?: string | null) {
  const [url, setUrl] = useState<string | null>(() => (value && !value.startsWith("media:") ? value : cache.get(value ?? "") ?? null));
  useEffect(() => {
    let off = false;
    if (!value) { setUrl(null); return; }
    if (!value.startsWith("media:")) { setUrl(value); return; }
    const hit = cache.get(value);
    if (hit) { setUrl(hit); return; }
    supabase.storage.from(SITE_MEDIA_BUCKET).createSignedUrl(value.slice(6), 3600).then(({ data }) => {
      if (data?.signedUrl && !off) { cache.set(value, data.signedUrl); setUrl(data.signedUrl); }
    });
    return () => { off = true; };
  }, [value]);
  return url;
}

export function SiteImage({ src, alt, className }: { src?: string | null; alt?: string; className?: string }) {
  const url = useSiteMedia(src);
  if (!url) return <div className={`bg-gradient-to-br from-primary/25 via-accent to-primary/10 ${className ?? ""}`} aria-hidden />;
  return <img src={url} alt={alt ?? ""} loading="lazy" className={`object-cover ${className ?? ""}`} />;
}
