import { useAuth } from "@/lib/auth/AuthContext";
import { Eye, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

export function ImpersonationBanner() {
  const { impersonating, stopViewingTenant } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  if (!impersonating) return null;

  const exit = async () => {
    try {
      await stopViewingTenant();
      toast.success(t("superAdmin.exitedView"));
      navigate("/admin");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="sticky top-0 z-50 w-full bg-amber-500 text-amber-950 shadow">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 py-2 text-sm">
        <div className="flex items-center gap-2 min-w-0">
          <Eye className="h-4 w-4 shrink-0" />
          <span className="truncate">
            <strong>{t("superAdmin.viewingAs")}:</strong> {impersonating.name} ·{" "}
            <span className="opacity-80">{t("superAdmin.readOnly")}</span>
          </span>
        </div>
        <Button size="sm" variant="outline" className="bg-white/80 hover:bg-white" onClick={exit}>
          <LogOut className="h-3 w-3 me-1" />
          {t("superAdmin.exitView")}
        </Button>
      </div>
    </div>
  );
}
