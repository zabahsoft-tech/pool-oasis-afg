import { Facebook, Instagram, Linkedin, Youtube, Github, Globe, Twitter } from "lucide-react";
import { safeSocialUrl } from "@/lib/websiteContact";
export function SocialLinks({ links }: { links: { id: string; platform: string; href: string }[] }) {
  const icons: Record<string, typeof Globe> = { facebook: Facebook, instagram: Instagram, linkedin: Linkedin, youtube: Youtube, github: Github, twitter: Twitter, x: Twitter };
  return <div className="flex flex-wrap gap-2">{links.map((link) => {
    const href = safeSocialUrl(link.href); if (!href) return null;
    const Icon = icons[link.platform.toLowerCase().trim()] ?? Globe;
    return <a key={link.id} href={href} aria-label={link.platform} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 w-10 items-center justify-center rounded-full border bg-background text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"><Icon aria-hidden className="h-4 w-4" /></a>;
  })}</div>;
}