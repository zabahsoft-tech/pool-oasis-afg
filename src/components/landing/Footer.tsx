import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";

export function Footer({ data, lang }: { data: LandingContent["footer"]; lang: string }) {
  return (
    <footer className="border-t bg-muted/30 mt-16">
      <div className="max-w-6xl mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2">
          <div className="font-semibold">AquaPool</div>
          <p className="mt-2 text-sm text-muted-foreground max-w-xs">{pickText(data.tagline, lang)}</p>
          <div className="mt-4 text-sm text-muted-foreground space-y-1">
            {data.email && <div>{data.email}</div>}
            {data.phone && <div>{data.phone}</div>}
            {pickText(data.address, lang) && <div>{pickText(data.address, lang)}</div>}
          </div>
        </div>
        {data.columns.map((col) => (
          <div key={col.id}>
            <div className="font-semibold text-sm">{pickText(col.title, lang)}</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {col.links.map((l) => (
                <li key={l.id}><a href={l.href} className="hover:text-foreground">{pickText(l.label, lang)}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>{pickText(data.copyright, lang)}</span>
          <div className="flex gap-3">
            {data.social.map((s) => (
              <a key={s.id} href={s.href} className="hover:text-foreground">{s.platform}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
