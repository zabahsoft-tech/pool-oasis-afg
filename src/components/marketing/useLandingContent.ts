import { useEffect, useState } from "react";
import { fetchPublishedLanding, fetchDraftLanding } from "@/lib/landing/api";
import type { LandingContent } from "@/lib/landing/types";
import { DEFAULT_LANDING } from "@/lib/landing/defaults";

export function useLandingContent(draft = false) {
  const [content, setContent] = useState<LandingContent>(DEFAULT_LANDING);
  useEffect(() => {
    (draft ? fetchDraftLanding() : fetchPublishedLanding()).then(setContent).catch(() => setContent(DEFAULT_LANDING));
  }, [draft]);
  return content;
}
