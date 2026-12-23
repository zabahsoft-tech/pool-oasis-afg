import { supabase } from "@/integrations/supabase/client";
import { withDefaults } from "./defaults";
import type { LandingContent } from "./types";

export async function fetchPublishedLanding(): Promise<LandingContent> {
  const { data, error } = await supabase.rpc("get_landing_published");
  if (error) throw error;
  return withDefaults(data);
}

export async function fetchDraftLanding(): Promise<LandingContent> {
  const { data, error } = await supabase
    .from("landing_content")
    .select("draft")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  return withDefaults(data?.draft);
}

export async function saveDraft(draft: LandingContent) {
  const { error } = await supabase.rpc("save_landing_draft", { _draft: draft as any });
  if (error) throw error;
}

export async function publishLanding() {
  const { error } = await supabase.rpc("publish_landing");
  if (error) throw error;
}

export async function revertDraft() {
  const { error } = await supabase.rpc("revert_landing_draft");
  if (error) throw error;
}

export async function uploadLandingImage(file: File, section: string): Promise<string> {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${section}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("landing-media").upload(path, file, {
    upsert: false,
    contentType: file.type,
  });
  if (error) throw error;
  // 10-year signed URL (private bucket; workspace blocks public buckets).
  const { data, error: signErr } = await supabase.storage
    .from("landing-media")
    .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signErr) throw signErr;
  return data.signedUrl;
}

// Folders that hold landing-page photos. Brand logos live in another folder and are never touched.
const LANDING_MEDIA_FOLDERS = ["hero", "testimonials", "logos"] as const;

/** Storage paths of the landing photos that the given content still uses. */
export function landingMediaPaths(content: unknown): Set<string> {
  const used = new Set<string>();
  for (const match of JSON.stringify(content ?? {}).matchAll(/\/landing-media\/([^?"\\\s]+)/g)) {
    try { used.add(decodeURIComponent(match[1])); } catch { used.add(match[1]); }
  }
  return used;
}

export function unusedLandingMedia(stored: string[], content: unknown): string[] {
  const used = landingMediaPaths(content);
  return stored.filter((path) => LANDING_MEDIA_FOLDERS.some((folder) => path.startsWith(`${folder}/`)) && !used.has(path));
}

/**
 * Deletes landing photos that the live page no longer uses, so links handed out
 * while a photo was published stop working once it is withdrawn.
 */
export async function removeUnusedLandingMedia(content: unknown): Promise<number> {
  const bucket = supabase.storage.from("landing-media");
  const stored: string[] = [];
  for (const folder of LANDING_MEDIA_FOLDERS) {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await bucket.list(folder, { limit: 100, offset });
      if (error) throw error;
      for (const file of data ?? []) if (file.id) stored.push(`${folder}/${file.name}`);
      if ((data ?? []).length < 100) break;
    }
  }
  const unused = unusedLandingMedia(stored, content);
  if (!unused.length) return 0;
  const { error } = await bucket.remove(unused);
  if (error) throw error;
  return unused.length;
}
