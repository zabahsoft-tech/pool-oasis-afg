import { useEffect } from "react";
import { useBranding } from "@/lib/branding/useBranding";

/** Convert a hex color (#rgb or #rrggbb) to an HSL string "H S% L%" usable in CSS vars. */
function hexToHslTriplet(hex: string): string | null {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let s = 0, hue = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: hue = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: hue = ((b - r) / d + 2); break;
      case b: hue = ((r - g) / d + 4); break;
    }
    hue /= 6;
  }
  return `${Math.round(hue * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function setFavicon(url: string) {
  const head = document.head;
  head.querySelectorAll("link[rel='icon']").forEach((n) => n.remove());
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = url;
  head.appendChild(link);
}

/**
 * Applies platform-wide branding side-effects:
 *  - document.title suffix
 *  - favicon
 *  - --primary CSS var override
 */
export function BrandingEffects() {
  const b = useBranding();

  // Title (preserve any page-specific title set via Helmet)
  useEffect(() => {
    if (!b.name) return;
    // Set a fallback default title only if Helmet hasn't set one
    if (!document.title || document.title.trim() === "" || document.title.startsWith("Vite")) {
      document.title = b.name;
    }
  }, [b.name]);

  useEffect(() => {
    if (b.faviconUrl) setFavicon(b.faviconUrl);
  }, [b.faviconUrl]);

  useEffect(() => {
    if (!b.primaryColor) return;
    const hsl = hexToHslTriplet(b.primaryColor);
    if (!hsl) return;
    document.documentElement.style.setProperty("--primary", hsl);
  }, [b.primaryColor]);

  return null;
}
