import { useTranslation } from "react-i18next";
import { BLOCK_MAP } from "./blocks";
import { siteThemeVars } from "./theme";
import type { Block, SiteContext } from "./types";

export function SiteRenderer({ blocks, ctx, selectedId, onSelect }: {
  blocks: Block[]; ctx: SiteContext; selectedId?: string | null; onSelect?: (id: string) => void;
}) {
  const { i18n } = useTranslation();
  return (
    <div dir={i18n.dir()} style={siteThemeVars(ctx.tenant.brand_color) as React.CSSProperties} className="min-h-full bg-background text-foreground">
      {blocks.map((b) => {
        const def = BLOCK_MAP[b.type];
        if (!def) return null;
        const node = def.render({ ...def.defaults, ...b.props }, ctx);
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
