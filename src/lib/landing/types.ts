export type Lang = "en" | "fa" | "ps";
export type LocalizedText = { en: string; fa: string; ps: string };

export interface LandingContent {
  hero: {
    eyebrow: LocalizedText;
    title: LocalizedText;
    subtitle: LocalizedText;
    image: string; // URL
    primaryCta: { label: LocalizedText; href: string };
    secondaryCta: { label: LocalizedText; href: string };
  };
  features: {
    title: LocalizedText;
    subtitle: LocalizedText;
    items: Array<{
      id: string;
      icon: string;
      title: LocalizedText;
      description: LocalizedText;
    }>;
  };
  pricing: {
    enabled: boolean;
    title: LocalizedText;
    subtitle: LocalizedText;
    visiblePlanIds: string[];
    highlightedPlanId: string | null;
  };
  testimonials: {
    enabled: boolean;
    title: LocalizedText;
    items: Array<{
      id: string;
      quote: LocalizedText;
      author: string;
      role: LocalizedText;
      avatar: string;
    }>;
  };
  logos: {
    enabled: boolean;
    title: LocalizedText;
    items: Array<{ id: string; image: string; alt: string }>;
  };
  faq: {
    enabled: boolean;
    title: LocalizedText;
    items: Array<{ id: string; q: LocalizedText; a: LocalizedText }>;
  };
  telegram: {
    enabled: boolean;
    url: string; // Telegram channel link; the website draws its QR code from this
    title: LocalizedText;
    subtitle: LocalizedText;
  };
  footer: {
    tagline: LocalizedText;
    email: string;
    phone: string;
    whatsapp: string;
    hours: LocalizedText;
    address: LocalizedText;
    mapUrl: string;
    columns: Array<{
      id: string;
      title: LocalizedText;
      links: Array<{ id: string; label: LocalizedText; href: string }>;
    }>;
    social: Array<{ id: string; platform: string; href: string }>;
    copyright: LocalizedText;
  };
}

export const ICON_OPTIONS = [
  "Waves", "Users", "KeyRound", "BarChart3", "ShieldCheck",
  "CalendarDays", "CreditCard", "ShoppingBag", "Package", "Wallet",
  "Bell", "Megaphone", "Sparkles", "Zap", "Trophy", "Heart",
  "Globe", "Smartphone", "Lock", "TrendingUp",
] as const;
