import { appDate } from '@/lib/dates/calendar';
import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone } from "@/lib/phone";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Phone, MessageCircle, MapPin, Clock, Star, Gift, ShieldCheck, Check, X, ExternalLink, CalendarDays, Sparkles, UserPlus, LogIn, Navigation } from "lucide-react";
import { SiteImage } from "./SiteImage";
import { Section, Heading, SiteLink, Cta, list, fmtMoney, F, itemList, SocialIcons, SOCIAL_ICON } from "./parts";
import { socialUrl } from "./i18n";
import type { BlockDef } from "./blocks";
import type { BlockProps, SiteContext } from "./types";

const phoneOf = (ctx: SiteContext) => String(ctx.tenant.phone || "").replace(/[^\d+]/g, "");
const waOf = (ctx: SiteContext) => socialUrl("whatsapp", ctx.socials?.whatsapp || ctx.tenant.phone || "");
const mapsOf = (ctx: SiteContext, address?: string) => {
  const q = address || [ctx.tenant.address, ctx.tenant.city].filter(Boolean).join(", ") || ctx.tenant.name;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

function StickyBar({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { t } = useTranslation();
  const tel = phoneOf(ctx); const wa = waOf(ctx);
  const bar = <div className="grid grid-cols-3 gap-2 border-t bg-background/95 p-2 shadow-2xl backdrop-blur">
    {tel ? <Button asChild variant="outline" className="rounded-full"><SiteLink ctx={ctx} href={`tel:${tel}`}><Phone className="h-4 w-4 me-1" />{p.callLabel || t("site.public.call")}</SiteLink></Button> : <span />}
    {wa ? <Button asChild variant="outline" className="rounded-full"><SiteLink ctx={ctx} href={wa}><MessageCircle className="h-4 w-4 me-1" />WhatsApp</SiteLink></Button> : <span />}
    <Button asChild className="rounded-full"><SiteLink ctx={ctx} href={p.ctaHref}>{p.ctaLabel}</SiteLink></Button>
  </div>;
  if (ctx.preview) return <div className="mx-auto max-w-md px-4 py-4">{bar}</div>;
  return <><div className="h-16 md:hidden" /><div className="fixed inset-x-0 bottom-0 z-40 md:hidden">{bar}</div></>;
}

function Countdown({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { t } = useTranslation();
  const end = p.endsAt ? new Date(`${p.endsAt}T23:59:59`).getTime() : NaN;
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(i); }, []);
  const left = Math.max(0, (Number.isNaN(end) ? 0 : end) - now);
  if (!ctx.preview && !Number.isNaN(end) && left === 0) return null;
  const parts = [[Math.floor(left / 86400000), t("site.public.daysShort")], [Math.floor(left / 3600000) % 24, t("site.public.hoursShort")], [Math.floor(left / 60000) % 60, t("site.public.minutesShort")], [Math.floor(left / 1000) % 60, t("site.public.secondsShort")]] as const;
  return <Section><div className="flex flex-col items-center gap-6 rounded-3xl bg-gradient-to-br from-primary to-primary/70 px-6 py-10 text-center text-primary-foreground md:flex-row md:justify-between md:text-start">
    <div><span className="inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold"><Sparkles className="h-3.5 w-3.5" />{p.eyebrow}</span>
      <h2 className="mt-3 text-2xl font-bold md:text-3xl">{p.title}</h2></div>
    {!Number.isNaN(end) && <div dir="ltr" className="flex gap-2">{parts.map(([v, l], i) => <div key={i} className="min-w-16 rounded-2xl bg-primary-foreground/15 px-3 py-2 text-center"><div className="text-2xl font-extrabold tabular-nums">{String(v).padStart(2, "0")}</div><div className="text-[10px] uppercase opacity-80">{l}</div></div>)}</div>}
    <Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} variant="secondary" />
  </div></Section>;
}

function QuickRequest({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { t } = useTranslation();
  const [f, setF] = useState({ name: "", phone: "" }); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (ctx.preview) return;
    if (!isValidPhone(f.phone)) return toast.error(t("phoneValidation.invalid"));
    setBusy(true);
    const { error } = await supabase.functions.invoke("public-site", { body: { action: "contact", username: ctx.tenant.username, name: f.name, phone: normalizePhone(f.phone), message: `${t("site.public.trialRequest")}: ${p.title}` } });
    setBusy(false); if (error) { toast.error(t("site.public.sendFailed")); return; }
    toast.success(t("site.public.sent")); setF({ name: "", phone: "" });
  };
  return <Section muted><div className="grid items-center gap-8 overflow-hidden rounded-3xl border bg-card md:grid-cols-2">
    <SiteImage src={p.image} className="h-full min-h-56 w-full" />
    <div className="p-8"><h2 className="text-2xl font-bold text-foreground md:text-3xl">{p.title}</h2><p className="mt-2 text-muted-foreground">{p.subtitle}</p>
      <form onSubmit={submit} className="mt-6 space-y-3"><Input required maxLength={120} placeholder={t("site.public.name")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <PhoneInput required maxLength={40} dir="ltr" placeholder={t("site.public.phone")} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <Button type="submit" disabled={busy} className="w-full rounded-full"><CalendarDays className="h-4 w-4 me-2" />{p.buttonLabel}</Button></form></div>
  </div></Section>;
}

function PackageHighlight({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { t } = useTranslation();
  const idx = Math.min(Math.max(0, Number(p.index ?? 1) - 1), Math.max(0, ctx.packages.length - 1));
  const pk = ctx.packages[idx];
  if (!pk) return <Section><p className="text-center text-muted-foreground">{t("site.public.noPackages")}</p></Section>;
  return <Section><div className="mx-auto max-w-md rounded-3xl border-2 border-primary bg-card p-8 text-center shadow-xl">
    <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"><Star className="h-3.5 w-3.5" />{p.badge}</span>
    <h3 className="mt-4 text-2xl font-bold text-foreground">{pk.name}</h3>
    <div className="mt-2 text-4xl font-extrabold text-primary"><bdi>{fmtMoney(pk.price)}</bdi> <span className="text-base font-medium text-muted-foreground">AFN</span></div>
    <ul className="mt-4 space-y-1 text-sm text-muted-foreground">
      {pk.entries_included != null && <li className="flex justify-center gap-2"><Check className="h-4 w-4 text-primary" />{t("site.public.entries", { count: pk.entries_included })}</li>}
      {pk.duration_days != null && <li className="flex justify-center gap-2"><Check className="h-4 w-4 text-primary" />{t("site.public.days", { count: pk.duration_days })}</li>}
    </ul>
    <div className="mt-6"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} /></div>
  </div></Section>;
}

function Compare({ p }: { p: BlockProps }) {
  const cols = [p.col1, p.col2, p.col3].filter(Boolean) as string[];
  const cell = (v?: string) => { const x = (v ?? "").trim(); const lower = x.toLowerCase();
    if (["yes", "✓", "بله", "هو"].includes(lower)) return <Check className="mx-auto h-5 w-5 text-primary" />;
    if (["no", "-", "—", "نه"].includes(lower) || !x) return <X className="mx-auto h-4 w-4 text-muted-foreground" />;
    return <span>{x}</span>; };
  return <Section><Heading title={p.title} /><div className="overflow-x-auto rounded-2xl border bg-card"><table className="w-full min-w-[520px] text-sm">
    <thead><tr className="bg-muted/50"><th className="p-4 text-start">{p.featureLabel}</th>{cols.map((c, i) => <th key={i} className={`p-4 text-center ${i === 1 ? "text-primary" : ""}`}>{c}</th>)}</tr></thead>
    <tbody>{list(p, "items").map((r, i) => <tr key={i} className="border-t"><td className="p-4 font-medium text-foreground">{r.feature}</td>{cols.map((_, j) => <td key={j} className="p-4 text-center text-muted-foreground">{cell(r[`v${j + 1}`])}</td>)}</tr>)}</tbody>
  </table></div></Section>;
}

const Stars = ({ n }: { n: number }) => <div dir="ltr" className="flex justify-center gap-1">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`h-6 w-6 ${i <= Math.round(n) ? "fill-primary text-primary" : "text-muted-foreground/40"}`} />)}</div>;

export const EXTRA_BLOCKS: BlockDef[] = [
  { type: "sticky_actions", category: "conversion", defaults: { ctaLabel: "Join now", ctaHref: "contact", callLabel: "Call" },
    fields: [...F.cta, { key: "callLabel", type: "text" }], render: (p, ctx) => <StickyBar p={p} ctx={ctx} /> },
  { type: "offer_countdown", category: "conversion", defaults: { eyebrow: "Limited-time offer", title: "20% off monthly memberships — this month only.", endsAt: "", ctaLabel: "Claim offer", ctaHref: "contact" },
    fields: [{ key: "eyebrow", type: "text" }, F.title, { key: "endsAt", type: "date" }, ...F.cta], render: (p, ctx) => <Countdown p={p} ctx={ctx} /> },
  { type: "trial_booking", category: "conversion", defaults: { title: "Book a free trial", subtitle: "Leave your name and phone — we will call you to pick a time.", buttonLabel: "Request trial", image: "" },
    fields: [F.title, F.subtitle, { key: "buttonLabel", type: "text" }, F.image], render: (p, ctx) => <QuickRequest p={p} ctx={ctx} /> },
  { type: "package_highlight", category: "pricing", defaults: { badge: "Most popular", index: 1, ctaLabel: "Join now", ctaHref: "contact" },
    fields: [{ key: "badge", type: "text" }, { key: "index", type: "number" }, ...F.cta], render: (p, ctx) => <PackageHighlight p={p} ctx={ctx} /> },
  { type: "visit_today", category: "conversion", defaults: { title: "Visit us today", subtitle: "We are open now — come for a swim.", address: "", directionsLabel: "Get directions" },
    fields: [F.title, F.subtitle, { key: "directionsLabel", type: "text" }, { key: "address", type: "text" }],
    render: (p, ctx) => { const tel = phoneOf(ctx); return <Section><div className="flex flex-col items-center gap-5 rounded-3xl border bg-card p-8 text-center md:flex-row md:justify-between md:text-start">
      <div className="flex items-center gap-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-primary"><MapPin className="h-6 w-6" /></span><div><h2 className="text-2xl font-bold text-foreground">{p.title}</h2><p className="text-muted-foreground">{p.subtitle}</p></div></div>
      <div className="flex flex-wrap justify-center gap-2"><Button asChild size="lg" className="rounded-full"><SiteLink ctx={ctx} href={mapsOf(ctx, p.address)}><Navigation className="h-4 w-4 me-2" />{p.directionsLabel}</SiteLink></Button>
        {tel && <Button asChild size="lg" variant="outline" className="rounded-full"><SiteLink ctx={ctx} href={`tel:${tel}`}><Phone className="h-4 w-4 me-2" /><bdi>{ctx.tenant.phone}</bdi></SiteLink></Button>}</div>
    </div></Section>; } },
  { type: "gift_promo", category: "conversion", defaults: { title: "Give the gift of swimming", subtitle: "Gift cards and family packages for every occasion.", ctaLabel: "Ask about gifts", ctaHref: "contact", image: "" },
    fields: [F.title, F.subtitle, F.image, ...F.cta],
    render: (p, ctx) => <Section muted><div className="grid items-center gap-8 md:grid-cols-[1fr_1.2fr]"><div className="relative"><SiteImage src={p.image} className="aspect-[4/3] w-full rounded-3xl" /><span className="absolute -top-4 start-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg"><Gift className="h-6 w-6" /></span></div>
      <div><h2 className="text-3xl font-bold text-foreground">{p.title}</h2><p className="mt-3 text-lg text-muted-foreground">{p.subtitle}</p><div className="mt-6"><Cta ctx={ctx} label={p.ctaLabel} href={p.ctaHref} /></div></div></div></Section> },
  { type: "portal_invite", category: "conversion", defaults: { title: "Your member portal", subtitle: "Book sessions, check visits and renew online.", ctaLabel: "Sign up", loginLabel: "Log in" },
    fields: [F.title, F.subtitle, { key: "ctaLabel", type: "text" }, { key: "loginLabel", type: "text" }],
    render: (p, ctx) => <Section><div className="rounded-3xl bg-accent px-6 py-12 text-center"><h2 className="text-3xl font-bold text-foreground">{p.title}</h2><p className="mx-auto mt-3 max-w-xl text-muted-foreground">{p.subtitle}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3"><Button asChild size="lg" className="rounded-full"><SiteLink ctx={ctx} href={`/customer-signup?tenant=${encodeURIComponent(ctx.tenant.slug ?? "")}`}><UserPlus className="h-4 w-4 me-2" />{p.ctaLabel}</SiteLink></Button>
        <Button asChild size="lg" variant="outline" className="rounded-full"><SiteLink ctx={ctx} href="/auth"><LogIn className="h-4 w-4 me-2 rtl:-scale-x-100" />{p.loginLabel}</SiteLink></Button></div></div></Section> },

  { type: "social_follow_bar", category: "social", defaults: { title: "On social media", subtitle: "" },
    fields: [F.title, F.subtitle],
    render: (p, ctx) => <Section className="py-10"><div className="flex flex-col items-center justify-between gap-4 rounded-3xl border bg-card px-6 py-6 md:flex-row"><div><h2 className="text-xl font-bold text-foreground">{p.title}</h2>{p.subtitle && <p className="text-sm text-muted-foreground">{p.subtitle}</p>}</div><SocialIcons ctx={ctx} /></div></Section> },
  { type: "social_feed", category: "social", defaults: { title: "Follow us", network: "instagram", items: [{ image: "", url: "" }, { image: "", url: "" }, { image: "", url: "" }, { image: "", url: "" }] },
    fields: [F.title, { key: "network", type: "select", options: ["instagram", "facebook", "tiktok", "youtube", "telegram"] }, itemList("items", [{ key: "image", type: "image" }, { key: "url", type: "url" }])],
    render: (p, ctx) => { const Icon = SOCIAL_ICON[(p.network as keyof typeof SOCIAL_ICON) || "instagram"]; const profile = socialUrl(p.network || "instagram", ctx.socials?.[p.network as "instagram"]);
      return <Section><Heading title={p.title} /><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{list(p, "items").map((it, i) => <SiteLink key={i} ctx={ctx} href={it.url || profile || undefined} className="group relative block overflow-hidden rounded-2xl"><SiteImage src={it.image} className="aspect-square w-full transition group-hover:scale-105" /><span className="absolute end-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-background/80 text-primary"><Icon className="h-4 w-4" /></span></SiteLink>)}</div>
        {profile && <div className="mt-6 text-center"><Button asChild variant="outline" className="rounded-full"><SiteLink ctx={ctx} href={profile}><ExternalLink className="h-4 w-4 me-2" />{p.title}</SiteLink></Button></div>}</Section>; } },
  { type: "social_proof", category: "social", defaults: { items: [{ value: "10K+", label: "Followers" }, { value: "4.9", label: "Average rating" }, { value: "1,200+", label: "Happy swimmers" }] },
    fields: [itemList("items", [{ key: "value", type: "text" }, { key: "label", type: "text" }])],
    render: (p) => <Section className="py-10"><div className="grid gap-4 sm:grid-cols-3">{list(p, "items").map((it, i) => <div key={i} className="rounded-2xl border bg-card p-6 text-center"><bdi className="text-3xl font-extrabold text-primary">{it.value}</bdi><div className="mt-1 text-sm text-muted-foreground">{it.label}</div></div>)}</div></Section> },
  { type: "ratings_summary", category: "social", defaults: { title: "Rated by our swimmers", rating: "4.9", count: "320", subtitle: "Based on member reviews" },
    fields: [F.title, { key: "rating", type: "text" }, { key: "count", type: "text" }, F.subtitle],
    render: (p) => <Section muted><div className="mx-auto max-w-lg text-center"><h2 className="text-2xl font-bold text-foreground">{p.title}</h2><div className="mt-4 text-6xl font-extrabold text-primary"><bdi>{p.rating}</bdi></div><div className="mt-2"><Stars n={Number(p.rating) || 0} /></div><p className="mt-3 text-sm text-muted-foreground"><bdi>{p.count}</bdi> · {p.subtitle}</p></div></Section> },

  { type: "rules_safety", category: "info", defaults: { title: "Pool rules & safety", items: [{ title: "Shower before entering the pool" }, { title: "Swim cap required" }, { title: "Children under 10 with a guardian" }, { title: "No running on the deck" }, { title: "Follow the lifeguard's instructions" }] },
    fields: [F.title, itemList("items", [{ key: "title", type: "text" }])],
    render: (p) => <Section><Heading title={p.title} /><ul className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2">{list(p, "items").map((it, i) => <li key={i} className="flex items-center gap-3 rounded-2xl border bg-card p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-primary"><ShieldCheck className="h-5 w-5" /></span><span className="font-medium text-foreground">{it.title}</span></li>)}</ul></Section> },
  { type: "location_hours", category: "info", defaults: { title: "Hours & location", address: "", items: [{ title: "Saturday – Wednesday", text: "06:00 – 22:00" }, { title: "Thursday", text: "06:00 – 20:00" }, { title: "Friday", text: "14:00 – 22:00" }] },
    fields: [F.title, { key: "address", type: "text" }, itemList("items", [{ key: "title", type: "text" }, { key: "text", type: "text" }])],
    render: (p, ctx) => { const q = p.address || [ctx.tenant.address, ctx.tenant.city].filter(Boolean).join(", "); return <Section muted><Heading title={p.title} /><div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-3 rounded-3xl border bg-card p-6">{list(p, "items").map((it, i) => <div key={i} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0"><span className="flex items-center gap-2 font-medium text-foreground"><Clock className="h-4 w-4 text-primary" />{it.title}</span><bdi className="text-muted-foreground">{it.text}</bdi></div>)}
        {q && <p className="flex items-center gap-2 pt-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-primary" />{q}</p>}
        <Button asChild className="mt-2 w-full rounded-full"><SiteLink ctx={ctx} href={mapsOf(ctx, p.address)}><Navigation className="h-4 w-4 me-2" />Google Maps</SiteLink></Button></div>
      <div className="min-h-64 overflow-hidden rounded-3xl border">{q ? <iframe title="map" className="h-full min-h-64 w-full" loading="lazy" src={`https://maps.google.com/maps?q=${encodeURIComponent(q)}&output=embed`} /> : <div className="grid h-full min-h-64 place-items-center bg-muted"><MapPin className="h-10 w-10 text-muted-foreground" /></div>}</div>
    </div></Section>; } },

  { type: "coaches_spotlight", category: "about", defaults: { title: "Coach spotlight", items: [{ name: "Coach Ahmad", role: "Head coach", image: "", instagram: "" }, { name: "Coach Sara", role: "Kids instructor", image: "", instagram: "" }] },
    fields: [F.title, itemList("items", [{ key: "name", type: "text" }, { key: "role", type: "text" }, { key: "text", type: "textarea" }, { key: "image", type: "image" }, { key: "instagram", type: "url" }])],
    render: (p, ctx) => <Section><Heading title={p.title} /><div className="grid gap-6 md:grid-cols-2">{list(p, "items").map((c, i) => { const ig = socialUrl("instagram", c.instagram); const Ig = SOCIAL_ICON.instagram; return <div key={i} className="flex gap-5 rounded-3xl border bg-card p-5"><SiteImage src={c.image} className="h-28 w-28 shrink-0 rounded-2xl" /><div className="min-w-0"><h3 className="text-lg font-semibold text-foreground">{c.name}</h3><p className="text-sm text-primary">{c.role}</p>{c.text && <p className="mt-2 text-sm text-muted-foreground">{c.text}</p>}{ig && <SiteLink ctx={ctx} href={ig} className="mt-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><Ig className="h-4 w-4" /><bdi dir="ltr">{String(c.instagram).replace(/^https?:\/\/(www\.)?instagram\.com\//, "@")}</bdi></SiteLink>}</div></div>; })}</div></Section> },
  { type: "progress_story", category: "about", defaults: { title: "Real progress", body: "From afraid of water to swimming 50 meters in three months.", before: "", after: "", beforeLabel: "Before", afterLabel: "After" },
    fields: [F.title, F.body, { key: "before", type: "image" }, { key: "after", type: "image" }, { key: "beforeLabel", type: "text" }, { key: "afterLabel", type: "text" }],
    render: (p) => <Section><div className="grid items-center gap-8 md:grid-cols-2"><div className="grid grid-cols-2 gap-3">{[["before", p.beforeLabel], ["after", p.afterLabel]].map(([k, l]) => <div key={k} className="relative"><SiteImage src={p[k as string]} className="aspect-[3/4] w-full rounded-2xl" /><span className="absolute bottom-2 start-2 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold text-foreground">{l}</span></div>)}</div>
      <div><h2 className="text-3xl font-bold text-foreground">{p.title}</h2><p className="mt-3 text-lg text-muted-foreground">{p.body}</p></div></div></Section> },
  { type: "events_cards", category: "media", defaults: { title: "Events & news", items: [{ title: "Kids swim gala", date: "", text: "Medals and fun for every young swimmer.", image: "" }, { title: "Family fun day", date: "", text: "Games, music and free entry for kids.", image: "" }] },
    fields: [F.title, itemList("items", [{ key: "title", type: "text" }, { key: "date", type: "date" }, { key: "text", type: "textarea" }, { key: "image", type: "image" }, { key: "url", type: "url" }])],
    render: (p, ctx) => <EventCards p={p} ctx={ctx} /> },
  { type: "compare_table", category: "pricing", defaults: { title: "Compare plans", featureLabel: "Feature", col1: "Single visit", col2: "Monthly", col3: "Family",
      items: [{ feature: "Entries", v1: "1", v2: "Unlimited", v3: "Unlimited" }, { feature: "Locker", v1: "Yes", v2: "Yes", v3: "Yes" }, { feature: "Sauna", v1: "No", v2: "Yes", v3: "Yes" }] },
    fields: [F.title, { key: "featureLabel", type: "text" }, { key: "col1", type: "text" }, { key: "col2", type: "text" }, { key: "col3", type: "text" }, itemList("items", [{ key: "feature", type: "text" }, { key: "v1", type: "text" }, { key: "v2", type: "text" }, { key: "v3", type: "text" }])],
    render: (p) => <Compare p={p} /> },
];

function EventCards({ p, ctx }: { p: BlockProps; ctx: SiteContext }) {
  const { i18n } = useTranslation();
  return <Section muted><Heading title={p.title} /><div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{list(p, "items").map((e, i) => (
    <SiteLink key={i} ctx={ctx} href={e.url || undefined} className="group block overflow-hidden rounded-3xl border bg-card"><SiteImage src={e.image} className="aspect-video w-full" />
      <div className="p-5">{e.date && <bdi className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><CalendarDays className="h-3.5 w-3.5" />{appDate(new Date(`${e.date}T00:00:00`), i18n.language, { day: "numeric", month: "long", year: "numeric" })}</bdi>}
        <h3 className="mt-1 text-lg font-semibold text-foreground group-hover:text-primary">{e.title}</h3><p className="mt-1 text-sm text-muted-foreground">{e.text}</p></div></SiteLink>))}</div></Section>;
}
