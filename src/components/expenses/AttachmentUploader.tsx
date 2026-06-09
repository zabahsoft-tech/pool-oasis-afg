import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Paperclip, X, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

export type Attachment = { path: string; name: string; mime: string; size: number };

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = /^(image\/|application\/pdf)/;

export function AttachmentUploader({
  value,
  onChange,
  ownerKey,
  disabled,
}: {
  value: Attachment[];
  onChange: (v: Attachment[]) => void;
  ownerKey: string; // expense id, or "tmp/<uuid>" for new
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const need = value.filter((a) => a.mime.startsWith("image/") && !previews[a.path]);
      if (!need.length) return;
      const next: Record<string, string> = {};
      for (const a of need) {
        const { data } = await supabase.storage.from("expense-receipts").createSignedUrl(a.path, 3600);
        if (data?.signedUrl) next[a.path] = data.signedUrl;
      }
      if (!cancelled && Object.keys(next).length) setPreviews((p) => ({ ...p, ...next }));
    })();
    return () => { cancelled = true; };
  }, [value]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || !tenant) return;
    const list = Array.from(files);
    if (value.length + list.length > MAX_FILES) {
      toast.error(t("expenses.attachments.tooMany"));
      return;
    }
    setUploading(true);
    const added: Attachment[] = [];
    try {
      for (const f of list) {
        if (!ALLOWED.test(f.type)) { toast.error(t("expenses.attachments.invalidType")); continue; }
        if (f.size > MAX_BYTES) { toast.error(t("expenses.attachments.tooLarge")); continue; }
        const safe = f.name.replace(/[^\w.\-]+/g, "_");
        const path = `${tenant.id}/${ownerKey}/${crypto.randomUUID()}-${safe}`;
        const { error } = await supabase.storage.from("expense-receipts").upload(path, f, {
          contentType: f.type, upsert: false,
        });
        if (error) { toast.error(error.message); continue; }
        added.push({ path, name: f.name, mime: f.type, size: f.size });
      }
      if (added.length) onChange([...value, ...added]);
    } finally {
      setUploading(false);
    }
  };

  const remove = async (a: Attachment) => {
    await supabase.storage.from("expense-receipts").remove([a.path]);
    onChange(value.filter((x) => x.path !== a.path));
  };

  const open = async (a: Attachment) => {
    const { data } = await supabase.storage.from("expense-receipts").createSignedUrl(a.path, 3600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{t("expenses.attachments.title")}</span>
        <label>
          <input
            type="file"
            multiple
            accept="image/*,application/pdf"
            className="hidden"
            disabled={disabled || uploading}
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
          />
          <Button type="button" variant="outline" size="sm" disabled={disabled || uploading} asChild>
            <span className="cursor-pointer">
              {uploading ? <Loader2 className="h-4 w-4 me-2 animate-spin" /> : <Paperclip className="h-4 w-4 me-2" />}
              {t("expenses.attachments.add")}
            </span>
          </Button>
        </label>
      </div>

      {value.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("expenses.attachments.empty")}</p>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {value.map((a) => (
            <div key={a.path} className="group relative border rounded-md overflow-hidden bg-muted/30 aspect-square">
              <button type="button" onClick={() => open(a)} className="block w-full h-full">
                {a.mime.startsWith("image/") && previews[a.path] ? (
                  <img src={previews[a.path]} alt={a.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full p-2 text-center">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                    <span className="text-[10px] truncate w-full mt-1">{a.name}</span>
                  </div>
                )}
              </button>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => remove(a)}
                  className="absolute top-1 end-1 bg-background/90 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
