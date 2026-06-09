import { useTranslation } from "react-i18next";
import { useTenantSupport } from "@/lib/chat/useSupportChat";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { Card } from "@/components/ui/card";
import { Headphones } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";

export default function Support() {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const { thread, messages, loading, isTenantAdmin } = useTenantSupport();

  if (!isTenantAdmin) {
    return (
      <Card className="p-8 text-center text-muted-foreground">{t("support.adminsOnly")}</Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Headphones className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-semibold">{t("support.title")}</h1>
      </div>
      <p className="text-sm text-muted-foreground">{t("support.tenantSubtitle")}</p>

      <Card className="flex flex-col h-[calc(100vh-260px)] min-h-[420px] overflow-hidden">
        {loading || !thread || !tenant ? (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">{t("support.loading")}</div>
        ) : (
          <>
            <ChatWindow messages={messages} mySide="tenant_admin" emptyHint={t("support.emptyTenant")} />
            <ChatComposer threadId={thread.id} tenantId={tenant.id} senderRole="tenant_admin" />
          </>
        )}
      </Card>
    </div>
  );
}
