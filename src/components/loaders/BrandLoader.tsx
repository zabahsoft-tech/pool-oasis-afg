import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBranding } from "@/lib/branding/useBranding";

const MESSAGES = ["loader.connecting", "loader.preparing", "loader.almost"] as const;

/** Branded full-screen loader: logo inside a filling water drop, localized rotating status, RTL-aware. */
export function BrandLoader() {
  const { t, i18n } = useTranslation();
  const brand = useBranding();
  const [step, setStep] = useState(0);
  const dir = i18n.dir(i18n.language);

  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, MESSAGES.length - 1)), 1800);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div dir={dir} role="status" aria-live="polite" className="relative flex min-h-screen flex-col items-center justify-center gap-6 overflow-hidden bg-background px-6">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.12),transparent_60%)]" />
      <div className="relative h-24 w-24">
        <span aria-hidden className="absolute inset-0 rounded-full bg-primary/20 animate-loader-ripple" />
        <span aria-hidden className="absolute inset-0 rounded-full bg-primary/15 animate-loader-ripple [animation-delay:0.8s]" />
        <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-primary/30 bg-card shadow-lg">
          <svg aria-hidden viewBox="0 0 200 40" preserveAspectRatio="none" className="absolute bottom-0 h-1/2 w-[200%] animate-loader-wave fill-primary/25">
            <path d="M0 20 Q25 0 50 20 T100 20 T150 20 T200 20 V40 H0Z" />
          </svg>
          {brand.logoUrl ? (
            <img src={brand.logoUrl} alt="" className="relative h-12 w-12 object-contain" />
          ) : (
            <span className="relative text-3xl font-bold text-primary">{brand.shortName.charAt(0)}</span>
          )}
        </div>
      </div>
      <div className="relative space-y-2 text-center">
        <p className="text-lg font-semibold tracking-tight text-foreground">{brand.name}</p>
        <p key={step} className="text-sm text-muted-foreground animate-fade-in">{t(MESSAGES[step])}</p>
      </div>
      <div className="relative h-1 w-40 overflow-hidden rounded-full bg-muted">
        <span className="absolute inset-y-0 w-1/3 rounded-full bg-primary animate-loader-bar" />
      </div>
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}
