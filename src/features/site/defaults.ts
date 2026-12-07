import { BLOCK_MAP } from "./blocks";
import { newId, type Block } from "./types";

export const blockOf = (type: string): Block => ({ id: newId(), type, props: structuredClone(BLOCK_MAP[type]?.defaults ?? {}) });

/** Starter pages created the first time a pool opens the website builder. */
export const STARTER_PAGES: { slug: string; title: string; blocks: string[] }[] = [
  { slug: "home", title: "Home", blocks: ["nav_pill", "hero_wave", "stats_counters", "features_grid", "pricing_packages", "testimonials_grid", "cta_banner", "footer_columns"] },
  { slug: "about", title: "About", blocks: ["nav_pill", "about_story", "about_mission", "team_grid", "timeline", "footer_columns"] },
  { slug: "pricing", title: "Pricing", blocks: ["nav_pill", "hero_minimal", "pricing_packages", "entry_fees", "faq", "footer_columns"] },
  { slug: "contact", title: "Contact", blocks: ["nav_pill", "contact_cards", "contact_form", "opening_hours", "map_embed", "footer_columns"] },
];
export const SLUG_RE = /^[a-z0-9-]{1,60}$/;
