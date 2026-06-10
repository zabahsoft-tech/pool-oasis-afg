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
