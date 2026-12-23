// Public website photos are served through this function, never as long-lived
// links, so unpublishing a site (or removing a photo) withdraws access at once.
const MEDIA_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9._\-\/]{1,200}$/;

export function validMediaPath(path: string): boolean {
  return MEDIA_PATH.test(path) && !path.includes("..") && !path.includes("//");
}

/** Collects every "media:<path>" reference found anywhere inside published content. */
export function collectMediaRefs(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === "string") {
    if (value.startsWith("media:")) out.add(value.slice(6));
  } else if (Array.isArray(value)) {
    for (const item of value) collectMediaRefs(item, out);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectMediaRefs(item, out);
  }
  return out;
}

export function mediaUrl(base: string, username: string, path: string): string {
  return `${base}/functions/v1/public-site?u=${encodeURIComponent(username)}&m=${encodeURIComponent(path)}`;
}
