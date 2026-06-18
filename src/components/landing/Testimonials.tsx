import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { WaterDrop } from "./aquatic/WaterDrop";

export function Testimonials({ data, lang }: { data: LandingContent["testimonials"]; lang: string }) {
  if (!data.enabled || data.items.length === 0) return null;
  return (
    <section className="relative max-w-6xl mx-auto px-6 py-16">
      <div aria-hidden className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-64 bg-gradient-to-r from-transparent via-primary/5 to-transparent" />
      <h2 className="relative text-3xl md:text-4xl font-bold text-center">{pickText(data.title, lang)}</h2>
      <div className="relative mt-12 grid md:grid-cols-3 gap-6">
        {data.items.map((t) => (
          <figure
            key={t.id}
            className="relative rounded-2xl border bg-card p-6 pt-8 shadow-sm hover:shadow-lg transition-shadow"
          >
            <WaterDrop className="absolute -top-4 left-6 text-primary drop-shadow" size={28} />
            <blockquote className="text-foreground/90 italic leading-relaxed">
              {pickText(t.quote, lang)}
            </blockquote>
            <figcaption className="mt-5 flex items-center gap-3 border-t pt-4">
              {t.avatar ? (
                <img src={t.avatar} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-primary/20" />
              ) : (
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/30 to-accent/20" />
              )}
              <div>
                <div className="font-semibold text-sm">{t.author}</div>
                <div className="text-xs text-muted-foreground">{pickText(t.role, lang)}</div>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
