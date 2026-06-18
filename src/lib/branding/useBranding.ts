import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Branding = {
  name: string;
  shortName: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
  primaryColor: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
};

const DEFAULTS: Branding = {
  name: "AquaPool",
  shortName: "AquaPool",
  logoUrl: null,
  logoDarkUrl: null,
  faviconUrl: null,
  ogImageUrl: null,
  primaryColor: null,
  supportEmail: null,
  supportPhone: null,
};

export function useBranding(): Branding {
  const { data } = useQuery({
    queryKey: ["platform-branding"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_settings")
        .select(
          "brand_name, brand_short_name, logo_url, logo_dark_url, favicon_url, og_image_url, primary_color, support_email, support_phone"
        )
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  if (!data) return DEFAULTS;
  return {
    name: data.brand_name || DEFAULTS.name,
    shortName: data.brand_short_name || data.brand_name || DEFAULTS.shortName,
    logoUrl: data.logo_url || null,
    logoDarkUrl: data.logo_dark_url || null,
    faviconUrl: data.favicon_url || null,
    ogImageUrl: data.og_image_url || null,
    primaryColor: data.primary_color || null,
    supportEmail: data.support_email || null,
    supportPhone: data.support_phone || null,
  };
}
