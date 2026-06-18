import type { Block } from "@/docs/types";
import { Info, Copy, Check } from "lucide-react";
import { useState } from "react";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-").replace(/^-|-$/g, "");
}

export function DocBlock({ block }: { block: Block }) {
  const [copied, setCopied] = useState(false);

  switch (block.type) {
    case "p":
      return <p className="leading-7 text-foreground/85 [&:not(:first-child)]:mt-4">{block.text}</p>;

    case "h": {
      const id = slugify(block.text);
      return (
        <h2
          id={id}
          className="scroll-mt-24 group flex items-center gap-2 text-xl font-semibold tracking-tight mt-10 mb-3 pb-2 border-b border-border/60"
        >
          <span>{block.text}</span>
          <a
            href={`#${id}`}
            aria-label="Link to section"
            className="opacity-0 group-hover:opacity-100 transition text-muted-foreground hover:text-primary text-sm"
          >
            #
          </a>
        </h2>
      );
    }

    case "ul":
      return (
        <ul className="my-4 ms-6 space-y-2 text-foreground/85 [&>li]:relative [&>li]:ps-2">
          {block.items.map((i, idx) => (
            <li key={idx} className="marker:text-primary list-disc leading-7">{i}</li>
          ))}
        </ul>
      );

    case "ol":
      return (
        <ol className="my-4 ms-6 space-y-2 text-foreground/85">
          {block.items.map((i, idx) => (
            <li key={idx} className="marker:text-primary marker:font-semibold list-decimal leading-7">{i}</li>
          ))}
        </ol>
      );

    case "note":
      return (
        <div className="my-5 flex gap-3 rounded-lg border border-primary/20 bg-gradient-to-br from-primary/10 to-primary/5 p-4 text-sm shadow-sm">
          <div className="flex-shrink-0 mt-0.5">
            <div className="h-7 w-7 rounded-full bg-primary/15 flex items-center justify-center">
              <Info className="h-4 w-4 text-primary" />
            </div>
          </div>
          <div className="leading-6 text-foreground/90">{block.text}</div>
        </div>
      );

    case "code": {
      const copy = () => {
        navigator.clipboard.writeText(block.text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      };
      return (
        <div className="relative my-5 group">
          <pre className="rounded-lg border bg-muted/60 p-4 overflow-x-auto text-[13px] leading-relaxed font-mono">
            <code>{block.text}</code>
          </pre>
          <button
            onClick={copy}
            className="absolute top-2 end-2 rounded-md border bg-background/80 p-1.5 opacity-0 group-hover:opacity-100 transition hover:bg-accent"
            aria-label="Copy code"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      );
    }

    case "kbd":
      return (
        <div className="my-4 flex items-center gap-2 text-sm">
          {block.keys.map((k, i) => (
            <kbd
              key={i}
              className="rounded-md border border-border bg-gradient-to-b from-background to-muted px-2 py-1 text-xs font-mono shadow-sm"
            >
              {k}
            </kbd>
          ))}
          {block.text && <span className="text-muted-foreground ms-1">{block.text}</span>}
        </div>
      );
  }
}

export { slugify };
