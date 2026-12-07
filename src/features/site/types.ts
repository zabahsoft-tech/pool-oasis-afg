export type BlockProps = Record<string, any>;
export interface Block { id: string; type: string; props: BlockProps }

export type FieldType = "text" | "textarea" | "image" | "url" | "number" | "select" | "list" | "date";
export interface FieldDef {
  key: string;
  type: FieldType;
  options?: string[];
  fields?: FieldDef[]; // for list items
}

export interface SiteTenant {
  name: string; username: string; slug?: string | null; logo_url?: string | null; brand_color?: string | null;
  city?: string | null; phone?: string | null; email?: string | null; address?: string | null;
}
export interface SitePackage { id: string; name: string; type: string; price: number; entries_included: number | null; duration_days: number | null; color: string }
export interface SiteSession { name: string; starts_at: string; ends_at: string; gender: string }

export interface SiteContext {
  tenant: SiteTenant;
  nav: { slug: string; title: string }[];
  packages: SitePackage[];
  sessions: SiteSession[];
  preview?: boolean;
  lang?: import("./i18n").SiteLang;
  languages?: import("./i18n").SiteLang[];
  onLang?: (l: import("./i18n").SiteLang) => void;
  socials?: import("./i18n").Socials;
  currentSlug?: string;
}

export const newId = () => Math.random().toString(36).slice(2, 10);
