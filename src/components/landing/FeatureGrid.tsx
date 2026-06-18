import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { LucideIcon } from "./LucideIcon";
import { Ripple } from "./aquatic/Ripple";

export function FeatureGrid({ data, lang }: { data: LandingContent["features"]; lang: string }) {
  return (
    <section id="features" className="relative max-w-6xl mx-auto px-6 py-16">
      <div aria-hidden className="absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-accent/10 via-transparent to-transparent blur-2xl" />
      <div className="relative text-center max-w-2xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold">{pickText(data.title, lang)}</h2>
        <p className="mt-3 text-muted-foreground">{pickText(data.subtitle, lang)}</p>
      </div>
      <div className="relative mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {data.items.map((f, i) => (
          <div
            key={f.id}
            className="group relative overflow-hidden rounded-2xl border bg-card p-6 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all"
          >
            <div className="relative inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Ripple className="-inset-2 opacity-0 group-hover:opacity-100 transition-opacity" size={64} />
              <LucideIcon name={f.icon} className="h-5 w-5 relative" />
            </div>
            <div className="mt-4 font-semibold">{pickText(f.title, lang)}</div>
            <div className="mt-1 text-sm text-muted-foreground">{pickText(f.description, lang)}</div>
            {/* subtle wave accent in bottom corner */}
            <svg aria-hidden viewBox="0 0 80 24" className="absolute bottom-0 right-0 w-24 h-7 text-primary/10">
              <path d="M0,16 C20,4 40,24 60,12 C70,7 75,10 80,12 L80,24 L0,24 Z" fill="currentColor" />
            </svg>
          </div>
        ))}
      </div>
    </section>
  );
}
