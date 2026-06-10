import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";

export function LogoCloud({ data, lang }: { data: LandingContent["logos"]; lang: string }) {
  if (!data.enabled || data.items.length === 0) return null;
  return (
    <section className="max-w-6xl mx-auto px-6 py-12">
      <p className="text-center text-sm text-muted-foreground uppercase tracking-wider">{pickText(data.title, lang)}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-6 opacity-70">
        {data.items.map((l) => (
          <img key={l.id} src={l.image} alt={l.alt} className="h-10 object-contain grayscale" />
        ))}
      </div>
    </section>
  );
}
