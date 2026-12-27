import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAssistantStatus } from "./HelpAssistant";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { appDateTime } from "@/lib/dates/calendar";
export function HelpAssistantSettings() {
  const { t, i18n } = useTranslation();
  const status = useAssistantStatus();
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (enabled: boolean | "refresh") => {
      if (enabled === "refresh") {
        const { error } = await supabase.functions.invoke("help-index", { body: {} });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("help_assistant_settings")
          .update({ enabled })
          .eq("id", true);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["help-assistant-status"] });
      toast.success(t("helpAI.saved"));
    },
    onError: () => toast.error(t("helpAI.refreshFailed")),
  });
  return (
    <section className="border rounded-xl p-5 flex flex-wrap gap-4 items-center bg-primary/[0.03]">
      <div className="flex-1 min-w-56">
        <div className="flex items-center gap-3">
          <Switch
            id="ai-help-enabled"
            checked={status.data?.enabled || false}
            onCheckedChange={(v) => mutation.mutate(v)}
            disabled={!status.data || mutation.isPending}
          />
          <Label htmlFor="ai-help-enabled">{t("helpAI.enabled")}</Label>
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          {status.error
            ? t("helpAI.unavailable")
            : t("helpAI.index", { count: status.data?.chunks || 0 })}
          {status.data?.updated_at &&
            ` · ${t("helpAI.updated")}: ${appDateTime(status.data.updated_at, i18n.language)}`}
        </p>
      </div>
      <Button
        variant="outline"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate("refresh")}
      >
        {t(mutation.isPending ? "helpAI.refreshing" : "helpAI.refresh")}
      </Button>
    </section>
  );
}
