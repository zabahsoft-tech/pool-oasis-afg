import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { useMaintenance } from "@/lib/maintenance/useMaintenance";

export function SuperAdminBypassBar() {
  const { t } = useTranslation();
  const { data } = useMaintenance();
  if (!data?.maintenance_on || !data?.is_super_admin) return null;
  return (
    <div className="sticky top-0 z-50 bg-amber-500/90 text-amber-950 text-xs px-3 py-1.5 flex items-center justify-center gap-2">
      <AlertTriangle className="h-3.5 w-3.5" />
      <span>{t("maintenance.bypassBar", "Maintenance mode is ON — only you (super admin) can see the app.")}</span>
      <Link to="/admin" className="underline font-medium">
        {t("maintenance.turnOff", "Turn off →")}
      </Link>
    </div>
  );
}
