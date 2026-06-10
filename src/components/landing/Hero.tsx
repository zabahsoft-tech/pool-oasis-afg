import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";

export function Hero({ data, lang }: { data: LandingContent["hero"]; lang: string }) {
  return (
    <section className="max-w-6xl mx-auto px-6 py-16 md:py-24">
      <div className="grid md:grid-cols-2 gap-12 items-center">
        <div>
          {pickText(data.eyebrow, lang) && (
            <div className="inline-block text-xs font-semibold uppercase tracking-wider text-primary bg-primary/10 rounded-full px-3 py-1">
              {pickText(data.eyebrow, lang)}
            </div>
          )}
          <h1 className="mt-4 text-4xl md:text-6xl font-bold tracking-tight text-foreground">
            {pickText(data.title, lang)}
          </h1>
          <p className="mt-6 text-lg text-muted-foreground leading-relaxed">
            {pickText(data.subtitle, lang)}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {pickText(data.primaryCta.label, lang) && (
              <Button size="lg" asChild>
                <Link to={data.primaryCta.href || "/signup-pool"}>{pickText(data.primaryCta.label, lang)}</Link>
              </Button>
            )}
            {pickText(data.secondaryCta.label, lang) && (
              <Button size="lg" variant="outline" asChild>
                <Link to={data.secondaryCta.href || "/auth"}>{pickText(data.secondaryCta.label, lang)}</Link>
              </Button>
            )}
          </div>
        </div>
        <div className="relative">
          {data.image ? (
            <img src={data.image} alt="" className="w-full rounded-3xl shadow-xl object-cover aspect-[4/3]" />
          ) : (
            <div className="w-full rounded-3xl bg-gradient-to-br from-primary/20 via-primary/5 to-transparent aspect-[4/3] flex items-center justify-center">
              <div className="w-24 h-24 rounded-full bg-primary/30 animate-pulse" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
