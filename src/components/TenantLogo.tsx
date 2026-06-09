import { Waves } from "lucide-react";
import { useLogoUrl } from "@/lib/tenantLogo";
import { cn } from "@/lib/utils";

interface Props {
  logoUrl?: string | null;
  name?: string;
  size?: number;
  className?: string;
  fallbackIcon?: boolean;
}

export function TenantLogo({ logoUrl, name, size = 36, className, fallbackIcon = true }: Props) {
  const url = useLogoUrl(logoUrl ?? null);
  if (url) {
    return (
      <img
        src={url}
        alt={name ? `${name} logo` : "Logo"}
        style={{ width: size, height: size }}
        className={cn("rounded-xl object-cover bg-card border", className)}
      />
    );
  }
  if (!fallbackIcon) return null;
  return (
    <div
      style={{ width: size, height: size }}
      className={cn("flex items-center justify-center rounded-xl bg-primary text-primary-foreground", className)}
    >
      <Waves style={{ width: size * 0.55, height: size * 0.55 }} />
    </div>
  );
}
