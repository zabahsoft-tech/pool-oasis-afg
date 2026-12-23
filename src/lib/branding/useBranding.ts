import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const PLATFORM_LOGO = "/brand/logo-z-wave.png";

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
  logoUrl: PLATFORM_LOGO,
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
      const { data, error } = await supabase.rpc("get_public_branding");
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
    logoUrl: data.logo_url || PLATFORM_LOGO,
    logoDarkUrl: data.logo_dark_url || null,
    faviconUrl: data.favicon_url || null,
    ogImageUrl: data.og_image_url || null,
    primaryColor: data.primary_color || null,
    supportEmail: data.support_email || null,
    supportPhone: data.support_phone || null,
  };
}
