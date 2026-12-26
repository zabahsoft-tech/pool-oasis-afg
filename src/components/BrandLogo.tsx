import { PLATFORM_LOGO, useBranding } from "@/lib/branding/useBranding";
import { useState } from "react";

/**
 * Renders the platform logo (with immediate Z badge fallback) at a given pixel size,
 * inside a rounded primary tile. Used in headers and sidebars.
 */
export function BrandLogo({ size = 36, className = "" }: { size?: number; className?: string }) {
  const { logoUrl, name } = useBranding();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const source = logoUrl && logoUrl !== failedUrl ? logoUrl : PLATFORM_LOGO;
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl bg-card ring-1 ring-border/60 flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <img src={source} alt={name} className="h-full w-full object-contain p-1"
        onError={() => setFailedUrl(source)} />
    </div>
  );
}
