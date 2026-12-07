import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Unlink, Copy, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export function TelegramLinkCard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [code, setCode] = useState<string | null>(null);
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { data: link } = useQuery({
    queryKey: ["telegram-link", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("telegram_links")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
    refetchInterval: code ? 3000 : false,
  });

  const generate = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("telegram-link-code", {
        body: {},
      });
      if (error) throw error;
      setCode(data.code);
      setDeepLink(data.deep_link);
    } catch (e: any) {
      toast.error(t("feedback.notifications.telegramLinkError"));
    } finally {
      setLoading(false);
    }
  };

  const unlink = useMutation({
    mutationFn: async () => {
      await supabase.from("telegram_links").delete().eq("user_id", user!.id);
    },
    onSuccess: () => {
      toast.success(t("notifications.telegram.unlinked", "Telegram unlinked"));
      qc.invalidateQueries({ queryKey: ["telegram-link"] });
      setCode(null);
      setDeepLink(null);
    },
    onError: () => toast.error(t("feedback.notifications.telegramUnlinkError")),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Send className="h-4 w-4" /> {t("notifications.telegram.title", "Telegram")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {link ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              {t("notifications.telegram.linked", "Linked")}
              {link.username && <span className="text-muted-foreground">@{link.username}</span>}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => unlink.mutate()}
              disabled={unlink.isPending}
            >
              <Unlink className="h-4 w-4 me-1" />
              {t("notifications.telegram.unlink", "Unlink")}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t(
                "notifications.telegram.help",
                "Receive notifications on Telegram. Generate a code, open the bot, and the link is set up automatically.",
              )}
            </p>
            {!code ? (
              <Button size="sm" onClick={generate} disabled={loading}>
                <Send className="h-4 w-4 me-1" />
                {t("notifications.telegram.link", "Link Telegram")}
              </Button>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Input readOnly value={code} className="font-mono text-lg text-center w-40" />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(code);
                      toast.success(t("common.copied", "Copied"));
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                {deepLink && (
                  <Button asChild size="sm" variant="default">
                    <a href={deepLink} target="_blank" rel="noreferrer">
                      {t("notifications.telegram.openBot", "Open Telegram bot")}
                    </a>
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">
                  {t(
                    "notifications.telegram.codeHint",
                    "Send /start with this code to the bot. The code expires in 15 minutes.",
                  )}
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
