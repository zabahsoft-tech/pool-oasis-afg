import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Waves, Instagram, Facebook, Youtube, Send, MessageCircle, Globe, Mail, Music2, Twitter } from "lucide-react";
import type { BlockProps, FieldDef, SiteContext } from "./types";
import { LANG_LABEL, SOCIALS, socialUrl, type SocialKind } from "./i18n";
/* ---------- helpers ---------- */
export const Section = ({ children, className = "", muted = false }: { children: ReactNode; className?: string; muted?: boolean }) => (
  <section className={`px-4 py-14 sm:px-8 md:py-20 ${muted ? "bg-muted/40" : ""} ${className}`}>
    <div className="mx-auto max-w-6xl">{children}</div>
  </section>
);
export const Heading = ({ title, subtitle, center = true }: { title?: string; subtitle?: string; center?: boolean }) =>
  title || subtitle ? (
    <div className={`mb-10 ${center ? "text-center mx-auto max-w-2xl" : ""}`}>
      {title && <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">{title}</h2>}
      {subtitle && <p className="mt-3 text-muted-foreground md:text-lg">{subtitle}</p>}
    </div>
  ) : null;

export function pageHref(ctx: SiteContext, slug: string) { return `/@${ctx.tenant.username}${slug && slug !== "home" ? `/${slug}` : ""}`; }
export function SiteLink({ ctx, href, children, className }: { ctx: SiteContext; href?: string; children: ReactNode; className?: string }) {
  const h = href || "#";
  if (ctx.preview) return <span className={className}>{children}</span>;
  if (/^(https?:|tel:|mailto:|#)/.test(h)) return <a href={h} className={className} target={h.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{children}</a>;
  return <Link to={h.startsWith("/") ? h : pageHref(ctx, h)} className={className}>{children}</Link>;
}
export function Cta({ ctx, label, href, variant = "default" }: { ctx: SiteContext; label?: string; href?: string; variant?: "default" | "outline" | "secondary" }) {
  if (!label) return null;
  return <Button asChild size="lg" variant={variant} className="rounded-full"><SiteLink ctx={ctx} href={href}>{label}</SiteLink></Button>;
}
export const Logo = ({ ctx, size = "h-10 w-10" }: { ctx: SiteContext; size?: string }) =>
  ctx.tenant.logo_url
    ? <img src={ctx.tenant.logo_url} alt={ctx.tenant.name} className={`${size} rounded-xl object-cover`} />
    : <span className={`${size} grid place-items-center rounded-xl bg-primary text-primary-foreground`}><Waves className="h-1/2 w-1/2" /></span>;
export const WaveDivider = ({ flip = false }: { flip?: boolean }) => (
  <svg viewBox="0 0 1440 80" className={`block w-full text-background ${flip ? "rotate-180" : ""}`} preserveAspectRatio="none" aria-hidden>
    <path fill="currentColor" d="M0,40 C240,80 480,0 720,32 C960,64 1200,16 1440,40 L1440,80 L0,80 Z" />
  </svg>
);
export const list = (p: BlockProps, k: string): BlockProps[] => (Array.isArray(p[k]) ? p[k] : []);
export const fmtMoney = (n: number) => new Intl.NumberFormat().format(n);

/* ---------- field presets ---------- */
export const F = {
  title: { key: "title", type: "text" } as FieldDef,
  subtitle: { key: "subtitle", type: "textarea" } as FieldDef,
  body: { key: "body", type: "textarea" } as FieldDef,
  image: { key: "image", type: "image" } as FieldDef,
  cta: [{ key: "ctaLabel", type: "text" }, { key: "ctaHref", type: "url" }] as FieldDef[],
  cta2: [{ key: "cta2Label", type: "text" }, { key: "cta2Href", type: "url" }] as FieldDef[],
};
export const itemList = (key: string, fields: FieldDef[]): FieldDef => ({ key, type: "list", fields });
export const tdItems = itemList("items", [{ key: "title", type: "text" }, { key: "text", type: "textarea" }]);


export const SOCIAL_ICON: Record<SocialKind, typeof Waves> = { instagram: Instagram, facebook: Facebook, tiktok: Music2, youtube: Youtube, telegram: Send, whatsapp: MessageCircle, x: Twitter, website: Globe, email: Mail };
/** Site-wide social links (set once in Website settings). */
export function SocialIcons({ ctx, className = "", tone = "accent", override }: { ctx: SiteContext; className?: string; tone?: "accent" | "inverse"; override?: BlockProps }) {
  const items = SOCIALS.map((k) => [k, socialUrl(k, override?.[k] || ctx.socials?.[k])] as const).filter(([, u]) => u);
  if (!items.length) return null;
  return <div className={`flex flex-wrap items-center gap-2 ${className}`}>{items.map(([k, u]) => { const Icon = SOCIAL_ICON[k]; return (
    <SiteLink key={k} ctx={ctx} href={u!} className={`grid h-10 w-10 place-items-center rounded-full transition ${tone === "inverse" ? "bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/25" : "bg-accent text-primary hover:bg-primary hover:text-primary-foreground"}`}><span className="sr-only">{k}</span><Icon className="h-4 w-4" /></SiteLink>); })}</div>;
}
/** Visitor language menu for the public site. */
export function SiteLangSwitch({ ctx, inverse = false }: { ctx: SiteContext; inverse?: boolean }) {
  const { t } = useTranslation();
  const langs = ctx.languages ?? [];
  if (langs.length < 2 || !ctx.onLang) return null;
  return <div role="group" aria-label={t("site.public.language")} className={`flex items-center gap-0.5 rounded-full border p-0.5 text-xs ${inverse ? "border-primary-foreground/30" : "bg-background/70"}`}>
    {langs.map((l) => <button key={l} type="button" onClick={() => ctx.onLang!(l)} className={`rounded-full px-2.5 py-1 font-medium transition ${ctx.lang === l ? "bg-primary text-primary-foreground" : inverse ? "text-primary-foreground/80" : "text-muted-foreground hover:text-foreground"}`}>{LANG_LABEL[l]}</button>)}
  </div>;
}
