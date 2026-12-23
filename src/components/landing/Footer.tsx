import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { Mail, Phone, MessageCircle, MapPin, Clock, Twitter, Facebook, Instagram, Linkedin, Youtube, Github, Globe } from "lucide-react";
import { WaveDivider } from "./aquatic/WaveDivider";
import { BrandLogo } from "@/components/BrandLogo";
import { useBranding } from "@/lib/branding/useBranding";
import { useTranslation } from "react-i18next";
import { DeveloperCredit } from "@/components/DeveloperCredit";

const SOCIAL_ICONS: Record<string, typeof Globe> = {
  twitter: Twitter, x: Twitter, facebook: Facebook, instagram: Instagram,
  linkedin: Linkedin, youtube: Youtube, github: Github,
};
function SocialIcon({ platform }: { platform: string }) {
  const Icon = SOCIAL_ICONS[platform.trim().toLowerCase()] || Globe;
  return <Icon className="h-4 w-4" />;
}

export function Footer({ data, lang }: { data: LandingContent["footer"]; lang: string }) {
  const { t } = useTranslation();
  const brand = useBranding();
  const address = pickText(data.address, lang);
  const hours = pickText(data.hours, lang);
  const waNumber = data.whatsapp.replace(/[^\d+]/g, "");
  return (
    <footer className="relative border-t bg-gradient-to-b from-muted/30 to-muted/60 mt-16">
      <div aria-hidden className="absolute -top-px left-0 right-0 -translate-y-full text-muted/60">
        <WaveDivider colorClassName="text-muted/60" />
      </div>
      <div className="max-w-6xl mx-auto px-6 py-14 md:py-16 grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-8">

        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <BrandLogo size={44} />
            <span className="font-display font-semibold text-xl">{brand.name}</span>
          </div>
          <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">{pickText(data.tagline, lang)}</p>
          {data.social.length > 0 && (
            <div className="flex gap-2 pt-1">
              {data.social.map((s) => (
                <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer"
                   aria-label={s.platform}
                   className="h-9 w-9 inline-flex items-center justify-center rounded-full border bg-background hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors">
                  <SocialIcon platform={s.platform} />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="md:col-span-4">
          <div className="font-semibold text-sm mb-4">{t("platformFooter.contact")}</div>
          <ul className="space-y-2.5 text-sm">
            {data.email && (
              <li><a href={`mailto:${data.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                <Mail className="h-4 w-4 shrink-0 text-primary" />{data.email}
              </a></li>
            )}
            {data.phone && (
              <li><a href={`tel:${data.phone.replace(/\s+/g, "")}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground" dir="ltr">
                <Phone className="h-4 w-4 shrink-0 text-primary" />{data.phone}
              </a></li>
            )}
            {data.whatsapp && (
              <li><a href={`https://wa.me/${waNumber.replace(/^\+/, "")}`} target="_blank" rel="noopener noreferrer"
                     className="flex items-center gap-2 text-muted-foreground hover:text-foreground" dir="ltr">
                <MessageCircle className="h-4 w-4 shrink-0 text-primary" />{data.whatsapp}
              </a></li>
            )}
            {address && (
              <li>
                <a href={data.mapUrl || `https://maps.google.com/?q=${encodeURIComponent(address)}`}
                   target="_blank" rel="noopener noreferrer"
                   className="flex items-start gap-2 text-muted-foreground hover:text-foreground">
                  <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>{address}</span>
                </a>
              </li>
            )}
            {hours && (
              <li className="flex items-start gap-2 text-muted-foreground">
                <Clock className="h-4 w-4 shrink-0 mt-0.5 text-primary" /><span>{hours}</span>
              </li>
            )}
          </ul>
        </div>

        <nav aria-label={t("platformFooter.links")} className="md:col-span-3 grid grid-cols-2 gap-6">
          {data.columns.map((col) => (
            <div key={col.id}>
              <div className="font-semibold text-sm mb-3">{pickText(col.title, lang)}</div>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {col.links.map((l) => (
                  <li key={l.id}><a href={l.href} className="hover:text-foreground">{pickText(l.label, lang)}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t">
        <div className="max-w-6xl mx-auto flex flex-col items-center justify-between gap-3 px-6 py-5 text-xs text-muted-foreground text-center md:flex-row md:text-start">
          <p>{pickText(data.copyright, lang)}</p>
          <DeveloperCredit />
        </div>
      </div>
    </footer>
  );
}
