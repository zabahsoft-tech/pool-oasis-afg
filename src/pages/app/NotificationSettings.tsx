import { TelegramLinkCard } from "@/components/notifications/TelegramLinkCard";
import { PreferencesMatrix } from "@/components/notifications/PreferencesMatrix";
import { useTranslation } from "react-i18next";

export default function NotificationSettings() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4 p-4 max-w-3xl">
      <h1 className="text-2xl font-bold">
        {t("notifications.settings", "Notification Settings")}
      </h1>
      <TelegramLinkCard />
      <PreferencesMatrix />
    </div>
  );
}
