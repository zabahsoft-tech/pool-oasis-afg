import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";

export function Testimonials({ data, lang }: { data: LandingContent["testimonials"]; lang: string }) {
  if (!data.enabled || data.items.length === 0) return null;
  return (
    <section className="max-w-6xl mx-auto px-6 py-16">
      <h2 className="text-3xl md:text-4xl font-bold text-center">{pickText(data.title, lang)}</h2>
      <div className="mt-12 grid md:grid-cols-3 gap-6">
        {data.items.map((t) => (
          <figure key={t.id} className="rounded-2xl border bg-card p-6 shadow-sm">
            <blockquote className="text-foreground italic">“{pickText(t.quote, lang)}”</blockquote>
            <figcaption className="mt-4 flex items-center gap-3">
              {t.avatar ? <img src={t.avatar} alt="" className="h-10 w-10 rounded-full object-cover" /> : <div className="h-10 w-10 rounded-full bg-muted" />}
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
