import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Loader2, X } from "lucide-react";
import { uploadLandingImage } from "@/lib/landing/api";
import { toast } from "sonner";

export function ImagePicker({ value, onChange, section }: { value: string; onChange: (url: string) => void; section: string }) {
  const [busy, setBusy] = useState(false);
  async function handle(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast.error("Max 5MB"); return; }
    setBusy(true);
    try {
      const url = await uploadLandingImage(f, section);
      onChange(url);
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }
  return (
    <div className="flex items-center gap-3">
      {value ? (
        <div className="relative">
          <img src={value} alt="" className="h-16 w-16 rounded-md object-cover border" />
          <button type="button" onClick={() => onChange("")} className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-0.5">
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <div className="h-16 w-16 rounded-md border border-dashed flex items-center justify-center text-muted-foreground text-xs">No image</div>
      )}
      <label>
        <input type="file" accept="image/*" className="hidden" onChange={handle} disabled={busy} />
        <Button asChild variant="outline" size="sm" disabled={busy}>
          <span>{busy ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Upload className="h-3 w-3 mr-1" />}Upload</span>
        </Button>
      </label>
    </div>
  );
}
