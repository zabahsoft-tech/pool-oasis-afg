import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Mail, Phone, MessageCircle, MapPin, Clock, BookOpen } from "lucide-react";
import { SEO } from "@/components/SEO";
import { MarketingLayout, PageHero } from "@/components/marketing/MarketingLayout";
import { Reveal } from "@/components/marketing/Reveal";
import { useLandingContent } from "@/components/marketing/useLandingContent";
import { ContactForm } from "@/components/landing/ContactForm";
import { TelegramChannel } from "@/components/landing/TelegramChannel";
import { SocialLinks } from "@/components/landing/SocialLinks";
import { safeSocialUrl } from "@/lib/websiteContact";
import { pickText } from "@/lib/landing/text";

export default function ContactPage() {
  const { t, i18n } = useTranslation();
  const content = useLandingContent();
  const f = content.footer;
  const lang = i18n.language || "en";
  const wa = f.whatsapp.replace(/[^\d]/g, "");
  const address = pickText(f.address, lang);
  const cards = [
    f.email && { icon: Mail, label: t("marketing.contact.email"), value: f.email, href: `mailto:${f.email}`, ltr: true },
    f.phone && { icon: Phone, label: t("marketing.contact.phone"), value: f.phone, href: `tel:${f.phone.replace(/\s+/g, "")}`, ltr: true },
    f.whatsapp && { icon: MessageCircle, label: t("marketing.contact.whatsapp"), value: f.whatsapp, href: `https://wa.me/${wa}`, ltr: true },
    address && { icon: MapPin, label: t("marketing.contact.address"), value: address, href: safeSocialUrl(f.mapUrl) || `https://maps.google.com/?q=${encodeURIComponent(address)}` },
    pickText(f.hours, lang) && { icon: Clock, label: t("marketing.contact.hours"), value: pickText(f.hours, lang) },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: string; href?: string; ltr?: boolean }[];
  return (
    <MarketingLayout content={content}>
      <SEO title="Contact — ZPool" description="Get a demo or help setting up your pool management software." path="/contact" />
      <PageHero eyebrow={t("marketing.nav.contact")} title={t("marketing.contact.title")} subtitle={t("marketing.contact.subtitle")} />
      <section className="max-w-5xl mx-auto px-6 pb-10 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <ContactForm />
        <div className="rounded-3xl bg-primary/5 border border-primary/15 p-8 space-y-5"><h2 className="font-display text-2xl font-semibold">{t("websiteContact.connect")}</h2><p className="text-muted-foreground">{t("websiteContact.connectDescription")}</p><SocialLinks links={f.social} />{f.phone && <a className="block text-primary font-semibold" href={`tel:${f.phone.replace(/\s/g, "")}`}><bdi dir="ltr">{f.phone}</bdi></a>}{f.email && <a className="block text-primary break-words" href={`mailto:${f.email}`}><bdi dir="ltr">{f.email}</bdi></a>}</div>
      </section>
      <Reveal><TelegramChannel data={content.telegram} lang={lang} compact /></Reveal>
      <section className="max-w-5xl mx-auto px-6 pb-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c, i) => {
          const body = (
            <div className="group h-full rounded-3xl border bg-card p-6 transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-[var(--shadow-elevated)]">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><c.icon className="h-5 w-5" /></div>
              <div className="mt-4 text-sm text-muted-foreground">{c.label}</div>
              <div className="mt-1 font-semibold break-words">{c.ltr ? <bdi dir="ltr">{c.value}</bdi> : c.value}</div>
            </div>
          );
          return <Reveal key={c.label} delay={i * 80}>{c.href ? <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="block h-full">{body}</a> : body}</Reveal>;
        })}
        <Reveal delay={cards.length * 80}>
          <Link to="/docs" className="group block h-full rounded-3xl p-6 text-primary-foreground transition-transform hover:-translate-y-1" style={{ background: "var(--gradient-primary)" }}>
            <BookOpen className="h-6 w-6" />
            <div className="mt-4 text-sm opacity-90">{t("marketing.contact.support")}</div>
            <div className="mt-1 font-semibold">{t("marketing.contact.supportLink")}</div>
          </Link>
        </Reveal>
      </section>
    </MarketingLayout>
  );
}
