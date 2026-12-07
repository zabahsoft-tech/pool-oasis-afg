import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Upload, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

interface Props {
  userId: string;            // owner of the avatar (must match auth.uid())
  path: string | null;       // current avatar storage path
  name?: string | null;      // for fallback initials
  size?: number;
  onChange: (newPath: string | null) => void;
  editable?: boolean;
}

export function AvatarUploader({ userId, path, name, size = 80, onChange, editable = true }: Props) {
  const { t } = useTranslation();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!path) { setUrl(null); return; }
      const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
      if (!cancelled) setUrl(data?.signedUrl ?? null);
    })();
    return () => { cancelled = true; };
  }, [path]);

  const handleFile = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t("feedback.toast.imageTooLarge"));
      return;
    }
    setBusy(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const newPath = `${userId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(newPath, file, {
      contentType: file.type, upsert: true,
    });
    if (error) { setBusy(false); toast.error(error.message); return; }
    if (path && path !== newPath && path.startsWith(`${userId}/`)) {
      await supabase.storage.from("avatars").remove([path]);
    }
    setBusy(false);
    onChange(newPath);
    toast.success(t("feedback.toast.avatarUpdated"));
  };

  const remove = async () => {
    if (!path) return;
    if (path.startsWith(`${userId}/`)) {
      await supabase.storage.from("avatars").remove([path]);
    }
    onChange(null);
  };

  const initials = (name ?? "?").trim().split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="flex items-center gap-4">
      <Avatar style={{ width: size, height: size }}>
        {url ? <AvatarImage src={url} alt="" /> : null}
        <AvatarFallback>{initials || "?"}</AvatarFallback>
      </Avatar>
      {editable && (
        <div className="flex flex-col gap-2">
          <label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
            />
            <Button asChild type="button" variant="outline" size="sm" disabled={busy}>
              <span><Upload className="h-4 w-4 me-2" />{busy ? t("profile.saving") : t("feedback.profile.uploadPhoto")}</span>
            </Button>
          </label>
          {path && (
            <Button type="button" variant="ghost" size="sm" onClick={remove}>
              <Trash2 className="h-4 w-4 me-2" />{t("feedback.profile.removePhoto")}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">{t("feedback.profile.photoFormats")}</p>
        </div>
      )}
    </div>
  );
}
