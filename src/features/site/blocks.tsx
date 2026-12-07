import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { toast } from "sonner";
import { Waves, Phone, Mail, MapPin, MessageCircle, Star, Check, Clock, Instagram, Facebook, Youtube, Send } from "lucide-react";
import { SiteImage } from "./SiteImage";
import type { BlockProps, FieldDef, SiteContext } from "./types";

export type BlockCategory = "navigation" | "hero" | "about" | "services" | "pricing" | "schedule" | "media" | "social" | "conversion" | "info" | "footer";

export interface BlockDef {
  type: string;
  category: BlockCategory;
  defaults: BlockProps;
  fields: FieldDef[];
  render: (p: BlockProps, ctx: SiteContext) => ReactNode;
}

/* ---------- helpers ---------- */
const Section = ({ children, className = "", muted = false }: { children: ReactNode; className?: string; muted?: boolean }) => (
  <section className={`px-4 py-14 sm:px-8 md:py-20 ${muted ? "bg-muted/40" : ""} ${className}`}>
    <div className="mx-auto max-w-6xl">{children}</div>
  </section>
);
const Heading = ({ title, subtitle, center = true }: { title?: string; subtitle?: string; center?: boolean }) =>
  title || subtitle ? (
    <div className={`mb-10 ${center ? "text-center mx-auto max-w-2xl" : ""}`}>
      {title && <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">{title}</h2>}
      {subtitle && <p className="mt-3 text-muted-foreground md:text-lg">{subtitle}</p>}
    </div>
  ) : null;

function pageHref(ctx: SiteContext, slug: string) { return `/@${ctx.tenant.username}${slug && slug !== "home" ? `/${slug}` : ""}`; }
function SiteLink({ ctx, href, children, className }: { ctx: SiteContext; href?: string; children: ReactNode; className?: string }) {
  const h = href || "#";
  if (ctx.preview) return <span className={className}>{children}</span>;
  if (/^(https?:|tel:|mailto:|#)/.test(h)) return <a href={h} className={className} target={h.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{children}</a>;
  return <Link to={h.startsWith("/") ? h : pageHref(ctx, h)} className={className}>{children}</Link>;
}
function Cta({ ctx, label, href, variant = "default" }: { ctx: SiteContext; label?: string; href?: string; variant?: "default" | "outline" | "secondary" }) {
  if (!label) return null;
  return <Button asChild size="lg" variant={variant} className="rounded-full"><SiteLink ctx={ctx} href={href}>{label}</SiteLink></Button>;
}
const Logo = ({ ctx, size = "h-10 w-10" }: { ctx: SiteContext; size?: string }) =>
  ctx.tenant.logo_url
    ? <img src={ctx.tenant.logo_url} alt={ctx.tenant.name} className={`${size} rounded-xl object-cover`} />
    : <span className={`${size} grid place-items-center rounded-xl bg-primary text-primary-foreground`}><Waves className="h-1/2 w-1/2" /></span>;
const WaveDivider = ({ flip = false }: { flip?: boolean }) => (
  <svg viewBox="0 0 1440 80" className={`block w-full text-background ${flip ? "rotate-180" : ""}`} preserveAspectRatio="none" aria-hidden>
    <path fill="currentColor" d="M0,40 C240,80 480,0 720,32 C960,64 1200,16 1440,40 L1440,80 L0,80 Z" />
  </svg>
);
const list = (p: BlockProps, k: string): BlockProps[] => (Array.isArray(p[k]) ? p[k] : []);
const fmtMoney = (n: number) => new Intl.NumberFormat().format(n);

/* ---------- field presets ---------- */
const F = {
  title: { key: "title", type: "text" } as FieldDef,
  subtitle: { key: "subtitle", type: "textarea" } as FieldDef,
  body: { key: "body", type: "textarea" } as FieldDef,
  image: { key: "image", type: "image" } as FieldDef,
  cta: [{ key: "ctaLabel", type: "text" }, { key: "ctaHref", type: "url" }] as FieldDef[],
  cta2: [{ key: "cta2Label", type: "text" }, { key: "cta2Href", type: "url" }] as FieldDef[],
};
const itemList = (key: string, fields: FieldDef[]): FieldDef => ({ key, type: "list", fields });
const tdItems = itemList("items", [{ key: "title", type: "text" }, { key: "text", type: "textarea" }]);

/* ---------- navigation ---------- */
function Nav({ ctx, p, style }: { ctx: SiteContext; p: BlockProps; style: "simple" | "centered" | "dark" | "pill" }) {
  const links = ctx.nav.map((n) => (
    <SiteLink key={n.slug} ctx={ctx} href={pageHref(ctx, n.slug)}
      className={`text-sm font-medium transition-colors hover:text-primary ${ctx.currentSlug === n.slug ? "text-primary" : style === "dark" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{n.title}</SiteLink>
  ));
  const brand = (
    <SiteLink ctx={ctx} href={pageHref(ctx, "home")} className="flex items-center gap-2.5">
      <Logo ctx={ctx} /><span className={`font-bold ${style === "dark" ? "text-primary-foreground" : "text-foreground"}`}>{ctx.tenant.name}</span>
    </SiteLink>
  );
  if (style === "centered") return (
    <header className="border-b bg-background/90 px-4 py-5 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4">{brand}<nav className="flex flex-wrap justify-center gap-6">{links}</nav></div>
    </header>
  );
  if (style === "pill") return (
    <header className="sticky top-0 z-30 px-4 pt-4">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 rounded-full border bg-background/85 px-4 py-2 shadow-lg backdrop-blur">
        {brand}<nav className="hidden gap-5 md:flex">{links}</nav><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} />
      </div>
    </header>
  );
  return (
    <header className={`sticky top-0 z-30 px-4 py-3 backdrop-blur ${style === "dark" ? "bg-primary" : "border-b bg-background/85"}`}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        {brand}<nav className="flex flex-wrap gap-5">{links}</nav>
        {p.ctaLabel && <Button asChild size="sm" variant={style === "dark" ? "secondary" : "default"} className="rounded-full"><SiteLink ctx={ctx} href={p.ctaHref}>{p.ctaLabel}</SiteLink></Button>}
      </div>
    </header>
  );
}

/* ---------- forms ---------- */
function ContactForm({ ctx, p }: { ctx: SiteContext; p: BlockProps }) {
  const { t } = useTranslation();
  const [f, setF] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ctx.preview) return;
    setBusy(true);
    const { error } = await supabase.functions.invoke("public-site", { body: { action: "contact", username: ctx.tenant.username, ...f } });
    setBusy(false);
    if (error) { toast.error(t("site.public.sendFailed")); return; }
    toast.success(t("site.public.sent"));
    setF({ name: "", phone: "", email: "", message: "", website: "" });
  };
  return (
    <Section muted>
      <div className="grid gap-10 md:grid-cols-2">
        <Heading title={p.title} subtitle={p.subtitle} center={false} />
        <form onSubmit={submit} className="space-y-3 rounded-2xl border bg-card p-6 shadow-sm">
          <Input required maxLength={120} placeholder={t("site.public.name")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input maxLength={40} placeholder={t("site.public.phone")} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <Input type="email" maxLength={200} placeholder={t("site.public.email")} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </div>
          <Textarea required maxLength={2000} rows={4} placeholder={t("site.public.message")} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
          <input tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} aria-hidden />
          <Button type="submit" disabled={busy} className="w-full rounded-full"><Send className="h-4 w-4 me-2" />{p.buttonLabel || t("site.public.send")}</Button>
        </form>
      </div>
    </Section>
  );
}

function ytEmbed(url?: string) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

/* ---------- registry ---------- */
const nav = (style: "simple" | "centered" | "dark" | "pill"): BlockDef => ({
  type: `nav_${style}`, category: "navigation", defaults: { ctaLabel: "Join now", ctaHref: "contact" }, fields: F.cta,
  render: (p, ctx) => <Nav ctx={ctx} p={p} style={style} />,
});

const hero = (type: string, defaults: BlockProps, render: BlockDef["render"], extra: FieldDef[] = []): BlockDef => ({
  type, category: "hero", defaults, fields: [F.title, F.subtitle, ...F.cta, ...F.cta2, ...extra], render,
});
const heroDefaults = { title: "Dive into a healthier life", subtitle: "Clean water, certified coaches and classes for every age.", ctaLabel: "See plans", ctaHref: "pricing", cta2Label: "Contact us", cta2Href: "contact" };

export const BLOCKS: BlockDef[] = [
  nav("simple"), nav("centered"), nav("dark"), nav("pill"),
  { type: "announcement_bar", category: "navigation", defaults: { text: "Summer classes now open — register today!", ctaLabel: "Learn more", ctaHref: "pricing" },
    fields: [{ key: "text", type: "text" }, ...F.cta],
    render: (p, ctx) => <div className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground">{p.text} {p.ctaLabel && <SiteLink ctx={ctx} href={p.ctaHref} className="ms-2 font-semibold underline">{p.ctaLabel}</SiteLink>}</div> },

  hero("hero_centered", heroDefaults, (p, ctx) => (
    <section className="relative overflow-hidden bg-gradient-to-b from-accent to-background px-4 pb-0 pt-20 text-center">
      <div className="mx-auto max-w-3xl pb-16">
        <h1 className="text-4xl font-extrabold tracking-tight text-foreground md:text-6xl">{p.title}</h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">{p.subtitle}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} /><Cta ctx={ctx} label={p.cta2Label} href={p.cta2Href} variant="outline" /></div>
      </div>
    </section>)),
  hero("hero_split", { ...heroDefaults, image: "" }, (p, ctx) => (
    <Section>
      <div className="grid items-center gap-10 md:grid-cols-2">
        <div><h1 className="text-4xl font-extrabold tracking-tight text-foreground md:text-5xl">{p.title}</h1>
          <p className="mt-5 text-lg text-muted-foreground">{p.subtitle}</p>
          <div className="mt-8 flex flex-wrap gap-3"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} /><Cta ctx={ctx} label={p.cta2Label} href={p.cta2Href} variant="outline" /></div></div>
        <SiteImage src={p.image} className="aspect-[4/3] w-full rounded-3xl shadow-xl" />
      </div>
    </Section>), [F.image]),
  hero("hero_wave", heroDefaults, (p, ctx) => (
    <section className="relative bg-primary text-primary-foreground">
      <div className="mx-auto max-w-4xl px-4 py-24 text-center">
        <Waves className="mx-auto mb-6 h-12 w-12 opacity-80" />
        <h1 className="text-4xl font-extrabold md:text-6xl">{p.title}</h1>
        <p className="mx-auto mt-5 max-w-xl text-lg opacity-90">{p.subtitle}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} variant="secondary" /></div>
      </div>
      <WaveDivider />
    </section>)),
  hero("hero_image", { ...heroDefaults, image: "" }, (p, ctx) => (
    <section className="relative isolate min-h-[70vh] overflow-hidden">
      <SiteImage src={p.image} className="absolute inset-0 -z-10 h-full w-full" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-foreground/80 via-foreground/40 to-transparent" />
      <div className="mx-auto flex min-h-[70vh] max-w-6xl flex-col justify-end px-4 pb-16 text-background">
        <h1 className="max-w-2xl text-4xl font-extrabold md:text-6xl">{p.title}</h1>
        <p className="mt-4 max-w-xl text-lg opacity-90">{p.subtitle}</p>
        <div className="mt-8 flex flex-wrap gap-3"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} /><Cta ctx={ctx} label={p.cta2Label} href={p.cta2Href} variant="secondary" /></div>
      </div>
    </section>), [F.image]),
  hero("hero_minimal", { ...heroDefaults, eyebrow: "Welcome" }, (p, ctx) => (
    <Section>
      <p className="text-sm font-semibold uppercase tracking-widest text-primary">{p.eyebrow}</p>
      <h1 className="mt-3 max-w-3xl text-5xl font-extrabold tracking-tight text-foreground md:text-7xl">{p.title}</h1>
      <p className="mt-6 max-w-xl text-lg text-muted-foreground">{p.subtitle}</p>
      <div className="mt-8 flex flex-wrap gap-3"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} /></div>
    </Section>), [{ key: "eyebrow", type: "text" }]),

  { type: "about_story", category: "about", defaults: { title: "Our story", body: "We opened our doors to give our city a safe, clean and friendly place to swim.", image: "" },
    fields: [F.title, F.body, F.image],
    render: (p) => <Section><div className="grid items-center gap-10 md:grid-cols-2"><SiteImage src={p.image} className="aspect-square w-full rounded-3xl" /><div><h2 className="text-3xl font-bold text-foreground">{p.title}</h2><p className="mt-4 whitespace-pre-line text-muted-foreground leading-relaxed">{p.body}</p></div></div></Section> },
  { type: "about_mission", category: "about", defaults: { title: "Our mission", body: "Teaching every child and adult to swim with confidence." },
    fields: [F.title, F.body],
    render: (p) => <Section muted><div className="mx-auto max-w-3xl text-center"><h2 className="text-sm font-semibold uppercase tracking-widest text-primary">{p.title}</h2><p className="mt-4 text-2xl font-semibold leading-relaxed text-foreground md:text-3xl">{p.body}</p></div></Section> },
  { type: "team_grid", category: "about", defaults: { title: "Meet our coaches", items: [{ name: "Coach Ahmad", role: "Head coach", image: "" }, { name: "Coach Sara", role: "Kids instructor", image: "" }, { name: "Coach Karim", role: "Lifeguard", image: "" }] },
    fields: [F.title, itemList("items", [{ key: "name", type: "text" }, { key: "role", type: "text" }, { key: "image", type: "image" }])],
    render: (p) => <Section><Heading title={p.title} /><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list(p, "items").map((m, i) => <div key={i} className="text-center"><SiteImage src={m.image} className="mx-auto aspect-square w-40 rounded-full" /><h3 className="mt-4 font-semibold text-foreground">{m.name}</h3><p className="text-sm text-muted-foreground">{m.role}</p></div>)}</div></Section> },
  { type: "stats_counters", category: "about", defaults: { items: [{ value: "1,200+", label: "Members" }, { value: "25°C", label: "Water temperature" }, { value: "12", label: "Coaches" }, { value: "7", label: "Days a week" }] },
    fields: [itemList("items", [{ key: "value", type: "text" }, { key: "label", type: "text" }])],
    render: (p) => <Section><div className="grid grid-cols-2 gap-6 md:grid-cols-4">{list(p, "items").map((s, i) => <div key={i} className="rounded-2xl border bg-card p-6 text-center"><div className="text-3xl font-extrabold text-primary"><bdi>{s.value}</bdi></div><div className="mt-1 text-sm text-muted-foreground">{s.label}</div></div>)}</div></Section> },
  { type: "timeline", category: "about", defaults: { title: "Our journey", items: [{ title: "2018", text: "Pool opened" }, { title: "2021", text: "Kids academy launched" }, { title: "2024", text: "New heated indoor pool" }] },
    fields: [F.title, tdItems],
    render: (p) => <Section><Heading title={p.title} /><ol className="mx-auto max-w-2xl space-y-6 border-s-2 border-primary/30 ps-6">{list(p, "items").map((s, i) => <li key={i} className="relative"><span className="absolute -start-[33px] top-1 h-4 w-4 rounded-full bg-primary" /><h3 className="font-bold text-foreground"><bdi>{s.title}</bdi></h3><p className="text-muted-foreground">{s.text}</p></li>)}</ol></Section> },

  { type: "features_grid", category: "services", defaults: { title: "Why swim with us", items: [{ title: "Clean water", text: "Filtered and tested every day." }, { title: "Expert coaches", text: "Certified and friendly." }, { title: "Flexible hours", text: "Open early until late." }] },
    fields: [F.title, F.subtitle, tdItems],
    render: (p) => <Section><Heading title={p.title} subtitle={p.subtitle} /><div className="grid gap-6 md:grid-cols-3">{list(p, "items").map((f, i) => <div key={i} className="rounded-2xl border bg-card p-6 shadow-sm"><div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-accent text-primary"><Check className="h-5 w-5" /></div><h3 className="font-semibold text-foreground">{f.title}</h3><p className="mt-2 text-sm text-muted-foreground">{f.text}</p></div>)}</div></Section> },
  { type: "features_icons", category: "services", defaults: { items: [{ title: "Lockers", text: "Secure storage" }, { title: "Showers", text: "Hot water" }, { title: "Cafe", text: "Healthy snacks" }, { title: "Parking", text: "Free spaces" }] },
    fields: [tdItems],
    render: (p) => <Section muted><div className="grid grid-cols-2 gap-6 md:grid-cols-4">{list(p, "items").map((f, i) => <div key={i} className="flex items-start gap-3"><Waves className="mt-1 h-5 w-5 shrink-0 text-primary" /><div><h3 className="font-semibold text-foreground">{f.title}</h3><p className="text-sm text-muted-foreground">{f.text}</p></div></div>)}</div></Section> },
  { type: "classes_cards", category: "services", defaults: { title: "Our classes", items: [{ title: "Kids swimming", text: "Ages 5–12", image: "" }, { title: "Adult beginners", text: "Learn at your pace", image: "" }, { title: "Aqua fitness", text: "Low impact workout", image: "" }] },
    fields: [F.title, itemList("items", [{ key: "title", type: "text" }, { key: "text", type: "textarea" }, { key: "image", type: "image" }])],
    render: (p) => <Section><Heading title={p.title} /><div className="grid gap-6 md:grid-cols-3">{list(p, "items").map((c, i) => <article key={i} className="overflow-hidden rounded-2xl border bg-card shadow-sm"><SiteImage src={c.image} className="aspect-video w-full" /><div className="p-5"><h3 className="font-semibold text-foreground">{c.title}</h3><p className="mt-1 text-sm text-muted-foreground">{c.text}</p></div></article>)}</div></Section> },
  { type: "swim_levels", category: "services", defaults: { title: "Swim levels", items: [{ title: "Beginner", text: "Water confidence and floating" }, { title: "Intermediate", text: "Strokes and breathing" }, { title: "Advanced", text: "Endurance and technique" }] },
    fields: [F.title, tdItems],
    render: (p) => <Section muted><Heading title={p.title} /><div className="grid gap-4 md:grid-cols-3">{list(p, "items").map((l, i) => <div key={i} className="rounded-2xl bg-card p-6"><div className="text-sm font-bold text-primary"><bdi>{i + 1}</bdi></div><h3 className="mt-2 text-lg font-semibold text-foreground">{l.title}</h3><p className="text-sm text-muted-foreground">{l.text}</p></div>)}</div></Section> },
  { type: "facilities_list", category: "services", defaults: { title: "Facilities", image: "", items: [{ title: "Olympic pool" }, { title: "Kids pool" }, { title: "Sauna" }, { title: "Changing rooms" }] },
    fields: [F.title, F.image, itemList("items", [{ key: "title", type: "text" }])],
    render: (p) => <Section><div className="grid items-center gap-10 md:grid-cols-2"><div><h2 className="text-3xl font-bold text-foreground">{p.title}</h2><ul className="mt-6 space-y-3">{list(p, "items").map((f, i) => <li key={i} className="flex items-center gap-3 text-foreground"><Check className="h-5 w-5 text-primary" />{f.title}</li>)}</ul></div><SiteImage src={p.image} className="aspect-[4/3] w-full rounded-3xl" /></div></Section> },

  { type: "pricing_packages", category: "pricing", defaults: { title: "Membership plans", subtitle: "Prices are always up to date.", ctaLabel: "Join now", ctaHref: "contact" },
    fields: [F.title, F.subtitle, ...F.cta],
    render: (p, ctx) => <PricingLive p={p} ctx={ctx} /> },
  { type: "pricing_table", category: "pricing", defaults: { title: "Pricing", items: [{ name: "Single visit", price: "300 AFN", features: "1 entry\nLocker" }, { name: "Monthly", price: "2,500 AFN", features: "Unlimited entries\nLocker\nSauna" }, { name: "Family", price: "6,000 AFN", features: "4 members\nPriority booking" }] },
    fields: [F.title, itemList("items", [{ key: "name", type: "text" }, { key: "price", type: "text" }, { key: "features", type: "textarea" }])],
    render: (p) => <Section><Heading title={p.title} /><div className="grid gap-6 md:grid-cols-3">{list(p, "items").map((pl, i) => <div key={i} className={`rounded-3xl border p-7 ${i === 1 ? "border-primary bg-primary text-primary-foreground shadow-xl" : "bg-card"}`}><h3 className="font-semibold">{pl.name}</h3><div className="mt-3 text-3xl font-extrabold"><bdi>{pl.price}</bdi></div><ul className="mt-5 space-y-2 text-sm">{String(pl.features ?? "").split("\n").filter(Boolean).map((f, j) => <li key={j} className="flex gap-2"><Check className="h-4 w-4 shrink-0" />{f}</li>)}</ul></div>)}</div></Section> },
  { type: "entry_fees", category: "pricing", defaults: { title: "Entry fees", items: [{ title: "Adult", text: "300 AFN" }, { title: "Child", text: "150 AFN" }, { title: "Student", text: "200 AFN" }] },
    fields: [F.title, tdItems],
    render: (p) => <Section muted><Heading title={p.title} /><div className="mx-auto max-w-lg divide-y rounded-2xl border bg-card">{list(p, "items").map((e, i) => <div key={i} className="flex justify-between gap-4 px-5 py-4"><span className="text-foreground">{e.title}</span><bdi className="font-semibold text-primary">{e.text}</bdi></div>)}</div></Section> },

  { type: "schedule_live", category: "schedule", defaults: { title: "Upcoming sessions", empty: "No sessions scheduled yet." },
    fields: [F.title, { key: "empty", type: "text" }],
    render: (p, ctx) => <ScheduleLive p={p} ctx={ctx} /> },
  { type: "opening_hours", category: "schedule", defaults: { title: "Opening hours", items: [{ title: "Saturday – Wednesday", text: "06:00 – 22:00" }, { title: "Thursday", text: "06:00 – 20:00" }, { title: "Friday", text: "14:00 – 22:00" }] },
    fields: [F.title, tdItems],
    render: (p) => <Section><Heading title={p.title} /><div className="mx-auto max-w-lg space-y-2">{list(p, "items").map((h, i) => <div key={i} className="flex items-center justify-between rounded-xl bg-muted/50 px-5 py-3"><span className="flex items-center gap-2 text-foreground"><Clock className="h-4 w-4 text-primary" />{h.title}</span><bdi className="font-medium text-foreground">{h.text}</bdi></div>)}</div></Section> },
  { type: "gender_hours", category: "schedule", defaults: { title: "Men & women hours", men: "Sat, Mon, Wed — 06:00–14:00", women: "Sun, Tue, Thu — 06:00–14:00", family: "Friday — 14:00–22:00" },
    fields: [F.title, { key: "men", type: "text" }, { key: "women", type: "text" }, { key: "family", type: "text" }],
    render: (p) => <GenderHours p={p} /> },

  { type: "gallery_grid", category: "media", defaults: { title: "Gallery", items: [{ image: "" }, { image: "" }, { image: "" }, { image: "" }, { image: "" }, { image: "" }] },
    fields: [F.title, itemList("items", [{ key: "image", type: "image" }, { key: "caption", type: "text" }])],
    render: (p) => <Section><Heading title={p.title} /><div className="grid grid-cols-2 gap-3 md:grid-cols-3">{list(p, "items").map((g, i) => <figure key={i}><SiteImage src={g.image} alt={g.caption} className="aspect-square w-full rounded-2xl" />{g.caption && <figcaption className="mt-1 text-xs text-muted-foreground">{g.caption}</figcaption>}</figure>)}</div></Section> },
  { type: "gallery_masonry", category: "media", defaults: { items: [{ image: "" }, { image: "" }, { image: "" }, { image: "" }, { image: "" }] },
    fields: [itemList("items", [{ key: "image", type: "image" }])],
    render: (p) => <Section><div className="columns-2 gap-3 md:columns-3 [&>*]:mb-3">{list(p, "items").map((g, i) => <SiteImage key={i} src={g.image} className={`w-full rounded-2xl ${i % 3 === 0 ? "aspect-[3/4]" : "aspect-square"}`} />)}</div></Section> },
  { type: "video_embed", category: "media", defaults: { title: "Take a tour", url: "" },
    fields: [F.title, { key: "url", type: "url" }],
    render: (p) => { const src = ytEmbed(p.url); return <Section><Heading title={p.title} /><div className="aspect-video overflow-hidden rounded-3xl bg-muted">{src && <iframe src={src} title={p.title} className="h-full w-full" allowFullScreen />}</div></Section>; } },
  { type: "image_banner", category: "media", defaults: { image: "", caption: "" },
    fields: [F.image, { key: "caption", type: "text" }],
    render: (p) => <section className="relative"><SiteImage src={p.image} className="h-72 w-full md:h-96" />{p.caption && <p className="absolute inset-x-0 bottom-0 bg-foreground/60 px-4 py-3 text-center text-background">{p.caption}</p>}</section> },

  { type: "testimonials_grid", category: "social", defaults: { title: "What our members say", items: [{ name: "Fatima", text: "My kids love the coaches!" }, { name: "Hamid", text: "The cleanest pool in the city." }, { name: "Laila", text: "Women-only hours are perfect." }] },
    fields: [F.title, itemList("items", [{ key: "name", type: "text" }, { key: "text", type: "textarea" }])],
    render: (p) => <Section muted><Heading title={p.title} /><div className="grid gap-6 md:grid-cols-3">{list(p, "items").map((r, i) => <blockquote key={i} className="rounded-2xl bg-card p-6 shadow-sm"><div className="mb-3 flex gap-0.5 text-primary">{[0, 1, 2, 3, 4].map((s) => <Star key={s} className="h-4 w-4 fill-current" />)}</div><p className="text-foreground">“{r.text}”</p><footer className="mt-4 text-sm font-semibold text-muted-foreground">— {r.name}</footer></blockquote>)}</div></Section> },
  { type: "testimonial_quote", category: "social", defaults: { text: "Swimming here changed my mornings. Friendly staff and spotless facilities.", name: "Ahmad R." },
    fields: [{ key: "text", type: "textarea" }, { key: "name", type: "text" }],
    render: (p) => <Section><figure className="mx-auto max-w-3xl text-center"><p className="text-2xl font-medium leading-relaxed text-foreground md:text-3xl">“{p.text}”</p><figcaption className="mt-6 font-semibold text-primary">{p.name}</figcaption></figure></Section> },
  { type: "logos_row", category: "social", defaults: { title: "Trusted by", items: [{ image: "" }, { image: "" }, { image: "" }, { image: "" }] },
    fields: [F.title, itemList("items", [{ key: "image", type: "image" }])],
    render: (p) => <Section><p className="mb-6 text-center text-sm font-semibold uppercase tracking-widest text-muted-foreground">{p.title}</p><div className="flex flex-wrap items-center justify-center gap-8">{list(p, "items").map((l, i) => <SiteImage key={i} src={l.image} className="h-12 w-28 rounded-lg opacity-80" />)}</div></Section> },

  { type: "cta_banner", category: "conversion", defaults: { title: "Ready to make a splash?", subtitle: "Book your first visit today.", ctaLabel: "Get started", ctaHref: "contact" },
    fields: [F.title, F.subtitle, ...F.cta],
    render: (p, ctx) => <Section><div className="rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground"><h2 className="text-3xl font-bold md:text-4xl">{p.title}</h2><p className="mt-3 opacity-90">{p.subtitle}</p><div className="mt-8"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} variant="secondary" /></div></div></Section> },
  { type: "cta_split", category: "conversion", defaults: { title: "Try a free trial lesson", subtitle: "No commitment. Just come and swim.", image: "", ctaLabel: "Book now", ctaHref: "contact" },
    fields: [F.title, F.subtitle, F.image, ...F.cta],
    render: (p, ctx) => <Section muted><div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-card md:grid-cols-2"><SiteImage src={p.image} className="h-full min-h-56 w-full" /><div className="p-8"><h2 className="text-3xl font-bold text-foreground">{p.title}</h2><p className="mt-3 text-muted-foreground">{p.subtitle}</p><div className="mt-6"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} /></div></div></div></Section> },
  { type: "signup_member", category: "conversion", defaults: { title: "Become a member", subtitle: "Create your account to book sessions and track visits.", ctaLabel: "Sign up" },
    fields: [F.title, F.subtitle, { key: "ctaLabel", type: "text" }],
    render: (p, ctx) => <Section><div className="flex flex-col items-center justify-between gap-6 rounded-3xl border-2 border-dashed border-primary/40 p-8 text-center md:flex-row md:text-start"><div><h2 className="text-2xl font-bold text-foreground">{p.title}</h2><p className="mt-2 text-muted-foreground">{p.subtitle}</p></div><Cta ctx={ctx} label={p.ctaLabel} href={`/customer-signup?tenant=${encodeURIComponent(ctx.tenant.slug ?? "")}`} /></div></Section> },
  { type: "whatsapp_button", category: "conversion", defaults: { title: "Questions? Message us", phone: "" },
    fields: [F.title, { key: "phone", type: "text" }],
    render: (p, ctx) => { const num = String(p.phone || ctx.tenant.phone || "").replace(/\D/g, ""); return <Section><div className="flex flex-wrap items-center justify-center gap-4"><h2 className="text-xl font-semibold text-foreground">{p.title}</h2>{num && <Button asChild size="lg" className="rounded-full"><SiteLink ctx={ctx} href={`https://wa.me/${num}`}><MessageCircle className="h-5 w-5 me-2" />WhatsApp</SiteLink></Button>}{num && <Button asChild size="lg" variant="outline" className="rounded-full"><SiteLink ctx={ctx} href={`tel:+${num}`}><Phone className="h-5 w-5 me-2" /><bdi>+{num}</bdi></SiteLink></Button>}</div></Section>; } },
  { type: "newsletter", category: "conversion", defaults: { title: "Stay in the loop", subtitle: "Leave your phone number and we will text you news and offers.", buttonLabel: "Subscribe" },
    fields: [F.title, F.subtitle, { key: "buttonLabel", type: "text" }],
    render: (p, ctx) => <Newsletter p={p} ctx={ctx} /> },

  { type: "faq", category: "info", defaults: { title: "Frequently asked questions", items: [{ title: "Do I need to bring a swim cap?", text: "Yes, caps are required for hygiene." }, { title: "Are there women-only hours?", text: "Yes, see our schedule." }, { title: "Can I freeze my membership?", text: "Ask the reception for options." }] },
    fields: [F.title, tdItems],
    render: (p) => <Section><Heading title={p.title} /><Accordion type="single" collapsible className="mx-auto max-w-3xl">{list(p, "items").map((q, i) => <AccordionItem key={i} value={String(i)}><AccordionTrigger className="text-start">{q.title}</AccordionTrigger><AccordionContent className="text-muted-foreground">{q.text}</AccordionContent></AccordionItem>)}</Accordion></Section> },
  { type: "contact_form", category: "info", defaults: { title: "Get in touch", subtitle: "Send us a message and we will reply soon.", buttonLabel: "" },
    fields: [F.title, F.subtitle, { key: "buttonLabel", type: "text" }],
    render: (p, ctx) => <ContactForm p={p} ctx={ctx} /> },
  { type: "map_embed", category: "info", defaults: { title: "Find us", address: "" },
    fields: [F.title, { key: "address", type: "text" }],
    render: (p, ctx) => { const q = p.address || [ctx.tenant.address, ctx.tenant.city].filter(Boolean).join(", "); return <Section><Heading title={p.title} /><div className="aspect-[16/7] overflow-hidden rounded-3xl border bg-muted">{q && <iframe title="map" className="h-full w-full" loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`} />}</div></Section>; } },
  { type: "contact_cards", category: "info", defaults: { title: "Contact" },
    fields: [F.title],
    render: (p, ctx) => <ContactCards p={p} ctx={ctx} /> },
  { type: "social_links", category: "info", defaults: { title: "Follow us", instagram: "", facebook: "", youtube: "", telegram: "" },
    fields: [F.title, { key: "instagram", type: "url" }, { key: "facebook", type: "url" }, { key: "youtube", type: "url" }, { key: "telegram", type: "url" }],
    render: (p, ctx) => <Section><div className="flex flex-col items-center gap-4"><h2 className="text-xl font-semibold text-foreground">{p.title}</h2><div className="flex gap-3">{([["instagram", Instagram], ["facebook", Facebook], ["youtube", Youtube], ["telegram", Send]] as const).filter(([k]) => p[k]).map(([k, Icon]) => <SiteLink key={k} ctx={ctx} href={p[k]} className="grid h-12 w-12 place-items-center rounded-full bg-accent text-primary transition hover:bg-primary hover:text-primary-foreground"><Icon className="h-5 w-5" /></SiteLink>)}</div></div></Section> },

  { type: "footer_simple", category: "footer", defaults: { text: "" }, fields: [{ key: "text", type: "text" }],
    render: (p, ctx) => <footer className="border-t px-4 py-8 text-center text-sm text-muted-foreground">© <bdi>{new Date().getFullYear()}</bdi> {ctx.tenant.name}{p.text ? ` · ${p.text}` : ""}</footer> },
  { type: "footer_columns", category: "footer", defaults: { about: "Your neighbourhood pool for fitness, fun and learning." }, fields: [{ key: "about", type: "textarea" }],
    render: (p, ctx) => <footer className="border-t bg-muted/40 px-4 py-12"><div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-3"><div><div className="flex items-center gap-2"><Logo ctx={ctx} size="h-8 w-8" /><span className="font-bold text-foreground">{ctx.tenant.name}</span></div><p className="mt-3 text-sm text-muted-foreground">{p.about}</p></div><nav className="flex flex-col gap-2">{ctx.nav.map((n) => <SiteLink key={n.slug} ctx={ctx} href={pageHref(ctx, n.slug)} className="text-sm text-muted-foreground hover:text-primary">{n.title}</SiteLink>)}</nav><div className="space-y-2 text-sm text-muted-foreground">{ctx.tenant.phone && <p className="flex gap-2"><Phone className="h-4 w-4" /><bdi>{ctx.tenant.phone}</bdi></p>}{ctx.tenant.email && <p className="flex gap-2"><Mail className="h-4 w-4" /><bdi>{ctx.tenant.email}</bdi></p>}{(ctx.tenant.address || ctx.tenant.city) && <p className="flex gap-2"><MapPin className="h-4 w-4" />{[ctx.tenant.address, ctx.tenant.city].filter(Boolean).join(", ")}</p>}</div></div></footer> },
  { type: "footer_dark", category: "footer", defaults: { tagline: "See you in the water!" }, fields: [{ key: "tagline", type: "text" }],
    render: (p, ctx) => <footer className="bg-primary px-4 pt-0 text-primary-foreground"><WaveDivider flip /><div className="mx-auto flex max-w-6xl flex-col items-center gap-3 py-10 text-center"><Logo ctx={ctx} /><p className="text-lg font-semibold">{p.tagline}</p><p className="text-sm opacity-75">© <bdi>{new Date().getFullYear()}</bdi> {ctx.tenant.name} · <bdi>@{ctx.tenant.username}</bdi></p></div></footer> },
];

export const BLOCK_MAP = Object.fromEntries(BLOCKS.map((b) => [b.type, b]));
export const BLOCK_CATEGORIES: BlockCategory[] = ["navigation", "hero", "about", "services", "pricing", "schedule", "media", "social", "conversion", "info", "footer"];

/* ---------- live/data blocks ---------- */
function PricingLive({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { t } = useTranslation();
  return <Section muted><Heading title={p.title} subtitle={p.subtitle} />
    {ctx.packages.length === 0 ? <p className="text-center text-muted-foreground">{t("site.public.noPackages")}</p> :
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{ctx.packages.map((pk) => (
        <div key={pk.id} className="flex flex-col rounded-3xl border bg-card p-7 shadow-sm">
          <span className="h-1.5 w-12 rounded-full" style={{ background: pk.color }} />
          <h3 className="mt-4 text-lg font-semibold text-foreground">{pk.name}</h3>
          <div className="mt-2 text-3xl font-extrabold text-primary"><bdi>{fmtMoney(pk.price)}</bdi> <span className="text-sm font-medium text-muted-foreground">AFN</span></div>
          <ul className="mt-4 flex-1 space-y-1 text-sm text-muted-foreground">
            {pk.entries_included != null && <li className="flex gap-2"><Check className="h-4 w-4 text-primary" />{t("site.public.entries", { count: pk.entries_included })}</li>}
            {pk.duration_days != null && <li className="flex gap-2"><Check className="h-4 w-4 text-primary" />{t("site.public.days", { count: pk.duration_days })}</li>}
          </ul>
          {p.ctaLabel && <div className="mt-6"><Button asChild className="w-full rounded-full"><SiteLink ctx={ctx} href={p.ctaHref}>{p.ctaLabel}</SiteLink></Button></div>}
        </div>))}</div>}
  </Section>;
}
function ScheduleLive({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { t, i18n } = useTranslation();
  return <Section><Heading title={p.title} />
    {ctx.sessions.length === 0 ? <p className="text-center text-muted-foreground">{p.empty}</p> :
      <div className="mx-auto max-w-3xl divide-y rounded-2xl border bg-card">{ctx.sessions.map((s, i) => (
        <div key={i} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div><div className="font-semibold text-foreground">{s.name}</div><div className="text-xs text-muted-foreground">{t(`site.public.gender.${s.gender}`, s.gender)}</div></div>
          <bdi className="text-sm text-foreground">{new Date(s.starts_at).toLocaleString(i18n.language, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</bdi>
        </div>))}</div>}
  </Section>;
}
function GenderHours({ p }: { p: BlockProps }) {
  const { t } = useTranslation();
  const rows = [["men", p.men], ["women", p.women], ["family", p.family]].filter(([, v]) => v);
  return <Section muted><Heading title={p.title} /><div className="grid gap-4 md:grid-cols-3">{rows.map(([k, v]) => <div key={k} className="rounded-2xl bg-card p-6 text-center"><div className="text-sm font-semibold uppercase tracking-wider text-primary">{t(`site.public.gender.${k}`)}</div><p className="mt-2 text-foreground">{v}</p></div>)}</div></Section>;
}
function ContactCards({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const items = [
    ctx.tenant.phone && { icon: Phone, value: ctx.tenant.phone, href: `tel:${ctx.tenant.phone}` },
    ctx.tenant.email && { icon: Mail, value: ctx.tenant.email, href: `mailto:${ctx.tenant.email}` },
    (ctx.tenant.address || ctx.tenant.city) && { icon: MapPin, value: [ctx.tenant.address, ctx.tenant.city].filter(Boolean).join(", ") },
  ].filter(Boolean) as { icon: typeof Phone; value: string; href?: string }[];
  return <Section><Heading title={p.title} /><div className="grid gap-4 md:grid-cols-3">{items.map((it, i) => <SiteLink key={i} ctx={ctx} href={it.href} className="flex items-center gap-4 rounded-2xl border bg-card p-6"><span className="grid h-12 w-12 place-items-center rounded-xl bg-accent text-primary"><it.icon className="h-5 w-5" /></span><bdi className="text-foreground">{it.value}</bdi></SiteLink>)}</div></Section>;
}
function Newsletter({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { t } = useTranslation();
  const [phone, setPhone] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ctx.preview || !phone.trim()) return;
    const { error } = await supabase.functions.invoke("public-site", { body: { action: "contact", username: ctx.tenant.username, name: t("site.public.subscriber"), phone, message: t("site.public.subscribeMsg") } });
    if (error) toast.error(t("site.public.sendFailed")); else { toast.success(t("site.public.subscribed")); setPhone(""); }
  };
  return <Section muted><div className="mx-auto max-w-xl text-center"><h2 className="text-2xl font-bold text-foreground">{p.title}</h2><p className="mt-2 text-muted-foreground">{p.subtitle}</p>
    <form onSubmit={submit} className="mt-6 flex gap-2"><Input required maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("site.public.phone")} className="rounded-full" /><Button type="submit" className="rounded-full">{p.buttonLabel}</Button></form></div></Section>;
}
