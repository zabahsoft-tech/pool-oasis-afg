import { BLOCK_MAP } from "./blocks";
import { newId, type Block } from "./types";
import { localizeDefaults } from "./i18n";

export const blockOf = (type: string): Block => ({ id: newId(), type, props: localizeDefaults(structuredClone(BLOCK_MAP[type]?.defaults ?? {})) });

/** Starter pages created the first time a pool opens the website builder. */
export const STARTER_PAGES: { slug: string; title: string; blocks: string[] }[] = [
  { slug: "home", title: "Home", blocks: ["nav_pill", "hero_wave", "stats_counters", "features_grid", "pricing_packages", "testimonials_grid", "cta_banner", "social_follow_bar", "footer_columns"] },
  { slug: "about", title: "About", blocks: ["nav_pill", "about_story", "about_mission", "team_grid", "timeline", "footer_columns"] },
  { slug: "pricing", title: "Pricing", blocks: ["nav_pill", "hero_minimal", "pricing_packages", "entry_fees", "faq", "footer_columns"] },
  { slug: "contact", title: "Contact", blocks: ["nav_pill", "contact_cards", "contact_form", "opening_hours", "map_embed", "footer_columns"] },
];
export const SLUG_RE = /^[a-z0-9-]{1,60}$/;

/** One-click high-converting home layout. */
export const RECOMMENDED_LAYOUT = ["nav_pill", "hero_wave", "social_proof", "features_grid", "package_highlight", "pricing_packages", "testimonials_grid", "offer_countdown", "trial_booking", "location_hours", "faq", "social_follow_bar", "footer_columns", "sticky_actions"];
