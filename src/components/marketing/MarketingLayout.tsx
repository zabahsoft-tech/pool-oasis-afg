import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { BrandLogo } from "@/components/BrandLogo";
import { useBranding } from "@/lib/branding/useBranding";
import { Footer } from "@/components/landing/Footer";
import { cn } from "@/lib/utils";
import type { LandingContent } from "@/lib/landing/types";

const LINKS = [
  { to: "/", key: "home", end: true },
  { to: "/features", key: "features" },
  { to: "/pricing", key: "pricing" },
  { to: "/about", key: "about" },
  { to: "/contact", key: "contact" },
  { to: "/docs", key: "help" },
];

export function MarketingLayout({ content, children, banner }: { content: LandingContent; children: ReactNode; banner?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const brand = useBranding();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    cn("relative px-3 py-2 text-sm font-medium rounded-full transition-colors",
      isActive ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground hover:bg-muted");

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-clip">
      {banner}
      <header className={cn("sticky top-0 z-50 transition-all duration-300",
        scrolled ? "bg-background/80 backdrop-blur-xl border-b shadow-sm" : "bg-transparent")}>
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-6 h-16">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <BrandLogo size={36} />
            <span className="font-display font-semibold text-lg">{brand.name}</span>
          </Link>
          <nav className="hidden lg:flex items-center gap-1" aria-label={t("marketing.nav.menu")}>
            {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>{(l.key === "help" ? t("help.title") : t(`marketing.nav.${l.key}`))}</NavLink>)}
          </nav>
          <div className="hidden lg:flex items-center gap-2">
            <div className="w-32"><LanguageSwitcher /></div>
            <Button variant="ghost" asChild><Link to="/auth">{t("marketing.nav.signIn")}</Link></Button>
            <Button asChild className="rounded-full shadow-[var(--shadow-glow)]"><Link to="/signup-pool">{t("marketing.nav.start")}</Link></Button>
          </div>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("marketing.nav.menu")}><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side={i18n.dir() === "rtl" ? "left" : "right"} className="w-72">
              <SheetTitle className="font-display">{brand.name}</SheetTitle>
              <nav className="mt-6 flex flex-col gap-1">
                {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setOpen(false)} className={linkCls}>{(l.key === "help" ? t("help.title") : t(`marketing.nav.${l.key}`))}</NavLink>)}
              </nav>
              <div className="mt-6 space-y-3">
                <LanguageSwitcher />
                <Button variant="outline" className="w-full" asChild><Link to="/auth">{t("marketing.nav.signIn")}</Link></Button>
                <Button className="w-full" asChild><Link to="/signup-pool">{t("marketing.nav.start")}</Link></Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>
      <main>{children}</main>
      <Footer data={content.footer} lang={i18n.language || "en"} />
    </div>
  );
}

/** Shared page header for inner marketing pages. */
export function PageHero({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <section className="relative overflow-hidden">
      <Blobs />
      <div className="relative max-w-4xl mx-auto px-6 pt-16 pb-12 md:pt-24 md:pb-16 text-center">
        {eyebrow && <div className="mk-reveal is-visible inline-block text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 ring-1 ring-primary/20 rounded-full px-3 py-1">{eyebrow}</div>}
        <h1 className="mk-reveal is-visible mt-4 font-display text-4xl md:text-6xl font-bold tracking-tight" style={{ animationDelay: "80ms" }}>{title}</h1>
        {subtitle && <p className="mk-reveal is-visible mt-5 text-lg text-muted-foreground max-w-2xl mx-auto" style={{ animationDelay: "160ms" }}>{subtitle}</p>}
      </div>
    </section>
  );
}

export function Blobs() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-0">
      <div className="absolute -top-24 start-[10%] h-72 w-72 rounded-full bg-primary/20 blur-3xl animate-mk-blob" />
      <div className="absolute top-10 end-[5%] h-80 w-80 rounded-full bg-chart-2/20 blur-3xl animate-mk-blob [animation-delay:-6s]" />
      <div className="absolute bottom-0 start-1/3 h-64 w-64 rounded-full bg-chart-4/10 blur-3xl animate-mk-blob [animation-delay:-12s]" />
    </div>
  );
}
