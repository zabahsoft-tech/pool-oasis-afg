import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { BubbleField } from "./aquatic/BubbleField";
import { PoolTilePattern } from "./aquatic/PoolTilePattern";
import { Ripple } from "./aquatic/Ripple";
import { WaveDivider } from "./aquatic/WaveDivider";
import { DashboardMock } from "@/components/marketing/Sections";
import { Blobs } from "@/components/marketing/MarketingLayout";

export function Hero({ data, lang }: { data: LandingContent["hero"]; lang: string }) {
  return (
    <section className="relative overflow-hidden">
      {/* Aquatic backdrop */}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-primary/10 via-accent/5 to-transparent" />
      <PoolTilePattern colorClassName="text-primary" opacity={0.05} />
      <BubbleField />
      <Blobs />

      <div className="relative max-w-6xl mx-auto px-6 py-16 md:py-24">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="relative mk-reveal is-visible">
            <Ripple className="-top-8 -left-10 hidden md:block" size={140} />
            {pickText(data.eyebrow, lang) && (
              <div className="inline-block text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 ring-1 ring-primary/20 rounded-full px-3 py-1 backdrop-blur-sm">
                {pickText(data.eyebrow, lang)}
              </div>
            )}
            <h1 className="mt-4 font-display text-4xl md:text-6xl font-bold tracking-tight text-foreground leading-[1.1]">
              {pickText(data.title, lang)}
            </h1>
            <p className="mt-6 text-lg text-muted-foreground leading-relaxed">
              {pickText(data.subtitle, lang)}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {pickText(data.primaryCta.label, lang) && (
                <Button size="lg" asChild className="rounded-full shadow-[var(--shadow-glow)] transition-transform hover:-translate-y-0.5">
                  <Link to={data.primaryCta.href || "/signup-pool"}>{pickText(data.primaryCta.label, lang)}</Link>
                </Button>
              )}
              {pickText(data.secondaryCta.label, lang) && (
                <Button size="lg" variant="outline" asChild className="rounded-full">
                  <Link to={data.secondaryCta.href || "/auth"}>{pickText(data.secondaryCta.label, lang)}</Link>
                </Button>
              )}
            </div>
          </div>
          <div className="relative mk-reveal is-visible" style={{ animationDelay: "200ms" }}>
            {data.image ? (
              <>
                <div aria-hidden className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-primary/20 via-accent/10 to-transparent blur-2xl" />
                <img src={data.image} alt="" className="relative w-full rounded-3xl shadow-2xl ring-1 ring-primary/10 object-cover aspect-[4/3] animate-mk-float" />
              </>
            ) : (
              <DashboardMock />
            )}
          </div>
        </div>
      </div>

      <WaveDivider colorClassName="text-background" className="-mb-px" />
    </section>
  );
}
