import { useRef, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Paperclip, Image as ImageIcon, Mic, Send, X, Square } from "lucide-react";
import { toast } from "sonner";
import {
  sendSupportMessage, uploadSupportAttachment,
} from "@/lib/chat/useSupportChat";

interface Props {
  threadId: string;
  tenantId: string;
  senderRole: "tenant_admin" | "super_admin";
  disabled?: boolean;
}

export function ChatComposer({ threadId, tenantId, senderRole, disabled }: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  // Voice recording
  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef<number>(0);
  const tickRef = useRef<number | null>(null);

  useEffect(() => () => {
    recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    if (tickRef.current) window.clearInterval(tickRef.current);
  }, []);

  const sendText = async () => {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      await sendSupportMessage({ threadId, tenantId, senderRole, body });
      setText("");
    } catch (e: any) {
      toast.error(e?.message ?? t("support.sendFailed"));
    } finally { setBusy(false); }
  };

  const handleFile = async (file: File, kind: "image" | "file") => {
    if (file.size > 25 * 1024 * 1024) { toast.error(t("support.maxFileSize")); return; }
    setBusy(true);
    try {
      const up = await uploadSupportAttachment(tenantId, threadId, file, file.name);
      await sendSupportMessage({
        threadId, tenantId, senderRole,
        attachment: { url: up.path, type: kind, name: file.name, size: up.size },
      });
    } catch (e: any) {
      toast.error(e?.message ?? t("support.uploadFailed"));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
      if (imageRef.current) imageRef.current.value = "";
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream, { mimeType: pickMime() });
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType });
        setRecordedBlob(blob);
        setRecordedDuration(Date.now() - startedAtRef.current);
        stream.getTracks().forEach((t) => t.stop());
      };
      startedAtRef.current = Date.now();
      setElapsed(0);
      tickRef.current = window.setInterval(() => setElapsed(Date.now() - startedAtRef.current), 200);
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
    } catch {
      toast.error(t("support.micDenied"));
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    if (tickRef.current) { window.clearInterval(tickRef.current); tickRef.current = null; }
    setRecording(false);
  };

  const cancelRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    if (tickRef.current) { window.clearInterval(tickRef.current); tickRef.current = null; }
    setRecording(false);
    setRecordedBlob(null);
    setRecordedDuration(0);
  };

  const sendVoice = async () => {
    if (!recordedBlob) return;
    setBusy(true);
    try {
      const ext = recordedBlob.type.includes("mp4") ? "m4a" : "webm";
      const up = await uploadSupportAttachment(tenantId, threadId, recordedBlob, `voice.${ext}`);
      await sendSupportMessage({
        threadId, tenantId, senderRole,
        attachment: { url: up.path, type: "voice", name: `voice.${ext}`, size: up.size, durationMs: recordedDuration },
      });
      setRecordedBlob(null);
      setRecordedDuration(0);
    } catch (e: any) {
      toast.error(e?.message ?? t("support.sendFailed"));
    } finally { setBusy(false); }
  };

  return (
    <div className="border-t bg-card p-2 md:p-3">
      <input type="file" ref={fileRef} className="hidden"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0], "file")} />
      <input type="file" ref={imageRef} className="hidden" accept="image/*"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0], "image")} />

      {recordedBlob ? (
        <div className="flex items-center gap-2 p-2 rounded-md bg-muted">
          <span className="text-sm flex-1">🎤 {(recordedDuration / 1000).toFixed(1)}s</span>
          <Button size="sm" variant="ghost" onClick={cancelRecording} type="button"><X className="h-4 w-4" /></Button>
          <Button size="sm" onClick={sendVoice} disabled={busy} type="button"><Send className="h-4 w-4" /></Button>
        </div>
      ) : recording ? (
        <div className="flex items-center gap-2 p-2 rounded-md bg-destructive/10">
          <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
          <span className="text-sm flex-1 tabular-nums">{t("support.recording")} {(elapsed / 1000).toFixed(1)}s</span>
          <Button size="sm" variant="ghost" onClick={cancelRecording} type="button"><X className="h-4 w-4" /></Button>
          <Button size="sm" onClick={stopRecording} type="button"><Square className="h-4 w-4" /></Button>
        </div>
      ) : (
        <div className="flex items-end gap-2">
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" type="button" onClick={() => imageRef.current?.click()} disabled={busy || disabled} title={t("support.attachImage")}>
              <ImageIcon className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" type="button" onClick={() => fileRef.current?.click()} disabled={busy || disabled} title={t("support.attachFile")}>
              <Paperclip className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" type="button" onClick={startRecording} disabled={busy || disabled} title={t("support.recordVoice")}>
              <Mic className="h-4 w-4" />
            </Button>
          </div>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendText(); }
            }}
            placeholder={t("support.placeholder")}
            rows={1}
            className="min-h-[40px] max-h-32 resize-none flex-1"
            disabled={busy || disabled}
          />
          <Button size="icon" onClick={sendText} disabled={busy || disabled || !text.trim()} type="button">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

function pickMime(): string {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  for (const m of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return "";
}
