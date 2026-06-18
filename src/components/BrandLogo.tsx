import { useBranding } from "@/lib/branding/useBranding";
import { Waves } from "lucide-react";

/**
 * Renders the platform logo (or fallback Waves icon) at a given pixel size,
 * inside a rounded primary tile. Used in headers and sidebars.
 */
export function BrandLogo({ size = 36, className = "" }: { size?: number; className?: string }) {
  const { logoUrl, name } = useBranding();
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl bg-primary text-primary-foreground flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {logoUrl ? (
        <img src={logoUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        <Waves style={{ width: size * 0.5, height: size * 0.5 }} />
      )}
    </div>
  );
}
