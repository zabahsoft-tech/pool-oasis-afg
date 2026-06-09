import { useEffect, useState } from "react";
import { signedAttachmentUrl } from "@/lib/chat/useSupportChat";
import { Download, FileText, Play, Pause, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  path: string;
  type: "image" | "file" | "voice";
  name?: string | null;
  size?: number | null;
  durationMs?: number | null;
}

export function AttachmentBubble({ path, type, name, size, durationMs }: Props) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    signedAttachmentUrl(path).then((u) => { if (on) setUrl(u); });
    return () => { on = false; };
  }, [path]);

  if (type === "image") {
    return (
      <a href={url ?? "#"} target="_blank" rel="noreferrer" className="block">
        {url ? (
          <img src={url} alt={name ?? "image"} className="max-h-64 max-w-full rounded-md object-cover" />
        ) : (
          <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-6 text-muted-foreground">
            <ImageIcon className="h-4 w-4" /> Loading…
          </div>
        )}
      </a>
    );
  }

  if (type === "voice") return <VoicePlayer url={url} durationMs={durationMs} />;

  return (
    <a
      href={url ?? "#"} target="_blank" rel="noreferrer" download={name ?? undefined}
      className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm hover:bg-accent"
    >
      <FileText className="h-4 w-4 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="truncate font-medium">{name ?? "file"}</div>
        {size != null && <div className="text-xs text-muted-foreground">{formatSize(size)}</div>}
      </div>
      <Download className="h-4 w-4 shrink-0" />
    </a>
  );
}

function VoicePlayer({ url, durationMs }: { url: string | null; durationMs?: number | null }) {
  const [audio] = useState(() => (typeof Audio !== "undefined" ? new Audio() : null));
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!audio || !url) return;
    audio.src = url;
    const onTime = () => setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    const onEnd = () => { setPlaying(false); setProgress(0); };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
    };
  }, [audio, url]);

  const toggle = () => {
    if (!audio || !url) return;
    if (playing) { audio.pause(); setPlaying(false); }
    else { audio.play(); setPlaying(true); }
  };

  return (
    <div className="flex items-center gap-3 rounded-full bg-background/50 px-3 py-2 min-w-[180px]">
      <Button type="button" size="icon" variant="secondary" className="h-8 w-8 rounded-full" onClick={toggle} disabled={!url}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">{formatDuration(durationMs)}</span>
    </div>
  );
}

function formatSize(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}
function formatDuration(ms?: number | null) {
  if (!ms) return "0:00";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
