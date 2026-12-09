import { appDateTime } from '@/lib/dates/calendar';
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Send, Megaphone } from "lucide-react";

type Audience = "all_tenants" | "active_only" | "specific_plan";

export function BroadcastTab() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [audience, setAudience] = useState<Audience>("all_tenants");
  const [planTier, setPlanTier] = useState<string>("pro");
  const [inApp, setInApp] = useState(true);
  const [telegram, setTelegram] = useState(true);
  const [pin, setPin] = useState(false);

  const { data: history = [] } = useQuery({
    queryKey: ["super-broadcasts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("super_broadcasts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  const send = useMutation({
    mutationFn: async () => {
      const channels: string[] = [];
      if (inApp) channels.push("in_app");
      if (telegram) channels.push("telegram");
      if (!title.trim()) throw new Error(t("superAdmin.broadcast.errorTitle"));
      if (channels.length === 0) throw new Error(t("superAdmin.broadcast.errorChannel"));
      const { data, error } = await supabase.functions.invoke("super-broadcast", {
        body: {
          title: title.trim(),
          body: body.trim() || null,
          link: link.trim() || null,
          audience,
          audience_filter: audience === "specific_plan" ? { plan_tier: planTier } : {},
          channels,
          pin_as_announcement: pin,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: (data: any) => {
      const s = data?.stats ?? {};
      toast.success(t("superAdmin.broadcast.sent", { count: s.notifications ?? 0 }));
      setTitle(""); setBody(""); setLink(""); setPin(false);
      qc.invalidateQueries({ queryKey: ["super-broadcasts"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Megaphone className="h-4 w-4" />
            {t("superAdmin.broadcast.compose")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("superAdmin.broadcast.title")}</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)}
                maxLength={200} placeholder={t("superAdmin.broadcast.titlePlaceholder")} />
            </div>
            <div className="space-y-2">
              <Label>{t("superAdmin.broadcast.audience")}</Label>
              <Select dir={i18n.dir()} value={audience} onValueChange={(v) => setAudience(v as Audience)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all_tenants">{t("superAdmin.broadcast.audAll")}</SelectItem>
                  <SelectItem value="active_only">{t("superAdmin.broadcast.audActive")}</SelectItem>
                  <SelectItem value="specific_plan">{t("superAdmin.broadcast.audPlan")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {audience === "specific_plan" && (
            <div className="space-y-2">
              <Label>{t("superAdmin.plan")}</Label>
              <Select dir={i18n.dir()} value={planTier} onValueChange={setPlanTier}>
                <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">{t("superAdmin.planName.free")}</SelectItem>
                  <SelectItem value="pro">{t("superAdmin.planName.pro")}</SelectItem>
                  <SelectItem value="enterprise">{t("superAdmin.planName.enterprise")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>{t("superAdmin.broadcast.body")}</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)}
              rows={4} placeholder={t("superAdmin.broadcast.bodyPlaceholder")} />
          </div>

          <div className="space-y-2">
            <Label>{t("superAdmin.broadcast.link")}</Label>
            <Input dir="ltr" className="text-start" value={link} onChange={(e) => setLink(e.target.value)}
              placeholder="https://..." />
          </div>

          <div className="flex flex-wrap gap-6 items-center">
            <label className="flex items-center gap-2 cursor-pointer">
              <Switch checked={inApp} onCheckedChange={setInApp} />
              <span className="text-sm">{t("superAdmin.broadcast.chInApp")}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Switch checked={telegram} onCheckedChange={setTelegram} />
              <span className="text-sm">{t("superAdmin.broadcast.chTelegram")}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Switch checked={pin} onCheckedChange={setPin} />
              <span className="text-sm">{t("superAdmin.broadcast.pin")}</span>
            </label>
          </div>

          <div className="rounded-md border p-3 bg-muted/30">
            <div className="text-xs text-muted-foreground mb-1 text-start">{t("superAdmin.broadcast.preview")}</div>
              <div className="font-medium flex items-start gap-2"><Megaphone className="h-4 w-4 mt-0.5 shrink-0 text-primary" /><span>{title || t("superAdmin.broadcast.titlePlaceholder")}</span></div>
              {body && <div className="text-sm mt-1 whitespace-pre-wrap break-words">{body}</div>}
          </div>

          <div className="flex justify-end">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button disabled={!title.trim() || send.isPending}>
                  <Send className="h-4 w-4 me-2" />
                  {t("superAdmin.broadcast.send")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("superAdmin.broadcast.confirmTitle")}</AlertDialogTitle>
                  <AlertDialogDescription>{t("superAdmin.broadcast.confirmDesc")}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => send.mutate()}>
                    {t("superAdmin.broadcast.send")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base text-start">{t("superAdmin.broadcast.history")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b">
                  <th className="py-2 px-2 text-start">{t("superAdmin.broadcast.colWhen")}</th>
                  <th className="py-2 px-2 text-start">{t("superAdmin.broadcast.title")}</th>
                  <th className="py-2 px-2 text-start">{t("superAdmin.broadcast.audience")}</th>
                  <th className="py-2 px-2 text-start">{t("superAdmin.broadcast.channels")}</th>
                  <th className="py-2 px-2 text-end">{t("superAdmin.broadcast.colDelivered")}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r: any) => (
                  <tr key={r.id} className="border-b">
                    <td className="py-2 px-2 text-xs text-muted-foreground whitespace-nowrap">
                      <bdi dir="ltr">{appDateTime(new Date(r.created_at), i18n.language)}</bdi>
                    </td>
                    <td className="py-2 px-2">
                      <div className="font-medium">{r.title}</div>
                      {r.body && <div className="text-xs text-muted-foreground line-clamp-1">{r.body}</div>}
                    </td>
                    <td className="py-2 px-2"><Badge variant="secondary">{r.audience === "active_only" ? t("superAdmin.broadcast.audActive") : r.audience === "specific_plan" ? t("superAdmin.broadcast.audPlan") : t("superAdmin.broadcast.audAll")}</Badge></td>
                    <td className="py-2 px-2">
                      <div className="flex flex-wrap gap-1">
                        {(r.channels ?? []).map((c: string) => (
                          <Badge key={c} variant="outline">{c === "telegram" ? t("superAdmin.broadcast.chTelegram") : t("superAdmin.broadcast.chInApp")}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-end"><bdi dir="ltr">{r.stats?.notifications ?? 0}</bdi></td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">—</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
