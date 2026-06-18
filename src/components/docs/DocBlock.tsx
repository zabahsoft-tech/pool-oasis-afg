import type { Block } from "@/docs/types";

export function DocBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "p":
      return <p className="leading-7 text-foreground/90">{block.text}</p>;
    case "h":
      return <h3 className="text-lg font-semibold mt-6 mb-2">{block.text}</h3>;
    case "ul":
      return (
        <ul className="list-disc ms-6 space-y-1 text-foreground/90">
          {block.items.map((i, idx) => <li key={idx}>{i}</li>)}
        </ul>
      );
    case "ol":
      return (
        <ol className="list-decimal ms-6 space-y-1 text-foreground/90">
          {block.items.map((i, idx) => <li key={idx}>{i}</li>)}
        </ol>
      );
    case "note":
      return (
        <div className="rounded-md border-s-4 border-primary bg-primary/5 px-4 py-3 text-sm">
          {block.text}
        </div>
      );
    case "code":
      return (
        <pre className="rounded-md bg-muted p-3 overflow-x-auto text-xs">
          <code>{block.text}</code>
        </pre>
      );
    case "kbd":
      return (
        <div className="flex items-center gap-2 text-sm">
          {block.keys.map((k, i) => (
            <kbd key={i} className="rounded border bg-muted px-2 py-0.5 text-xs font-mono">{k}</kbd>
          ))}
          {block.text && <span className="text-muted-foreground">{block.text}</span>}
        </div>
      );
  }
}
