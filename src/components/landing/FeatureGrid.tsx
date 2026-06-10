import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { LucideIcon } from "./LucideIcon";

export function FeatureGrid({ data, lang }: { data: LandingContent["features"]; lang: string }) {
  return (
    <section id="features" className="max-w-6xl mx-auto px-6 py-16">
      <div className="text-center max-w-2xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold">{pickText(data.title, lang)}</h2>
        <p className="mt-3 text-muted-foreground">{pickText(data.subtitle, lang)}</p>
      </div>
      <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {data.items.map((f) => (
          <div key={f.id} className="rounded-2xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <LucideIcon name={f.icon} className="h-5 w-5" />
            </div>
            <div className="mt-4 font-semibold">{pickText(f.title, lang)}</div>
            <div className="mt-1 text-sm text-muted-foreground">{pickText(f.description, lang)}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
