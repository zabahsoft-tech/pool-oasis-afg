import { useTranslation } from "react-i18next";
import { BLOCK_MAP } from "./blocks";
import { siteThemeVars } from "./theme";
import { fromI18n, langDir, resolveProps, type SiteLang } from "./i18n";
import type { Block, SiteContext } from "./types";

export function SiteRenderer({ blocks, ctx, selectedId, onSelect, lang, mainLang = "en" }: {
  blocks: Block[]; ctx: SiteContext; selectedId?: string | null; onSelect?: (id: string) => void; lang?: SiteLang; mainLang?: SiteLang;
}) {
  const { i18n } = useTranslation();
  const l = lang ?? ctx.lang ?? fromI18n(i18n.language);
  const c = { ...ctx, lang: l };
  return (
    <div dir={langDir(l)} lang={l} style={siteThemeVars(ctx.tenant.brand_color) as React.CSSProperties} className="min-h-full bg-background text-foreground">
      {blocks.map((b) => {
        const def = BLOCK_MAP[b.type];
        if (!def) return null;
        const node = def.render(resolveProps({ ...def.defaults, ...b.props }, l, mainLang), c);
        if (!onSelect) return <div key={b.id}>{node}</div>;
        return (
          <div key={b.id} onClickCapture={(e) => { e.preventDefault(); onSelect(b.id); }}
            className={`relative cursor-pointer outline-offset-[-2px] transition ${selectedId === b.id ? "outline outline-2 outline-primary" : "hover:outline hover:outline-1 hover:outline-primary/50"}`}>
            {node}
          </div>
        );
      })}
    </div>
  );
}
