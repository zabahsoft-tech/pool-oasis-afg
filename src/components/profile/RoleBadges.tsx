import { Badge } from "@/components/ui/badge";
import { useTranslation } from "react-i18next";
import { Shield, Crown, UserCog, KeyRound, ShoppingBag, User, ClipboardCheck } from "lucide-react";
import type { AppRole } from "@/lib/auth/AuthContext";

const META: Record<AppRole, { icon: any; classes: string; key: string }> = {
  super_admin:   { icon: Crown,       classes: "bg-amber-500/15 text-amber-600 ring-amber-500/30",   key: "roles.super_admin" },
  tenant_admin:  { icon: Shield,      classes: "bg-primary/15 text-primary ring-primary/30",          key: "roles.tenant_admin" },
  receptionist:  { icon: KeyRound,    classes: "bg-sky-500/15 text-sky-600 ring-sky-500/30",          key: "roles.receptionist" },
  shopkeeper:    { icon: ShoppingBag, classes: "bg-emerald-500/15 text-emerald-600 ring-emerald-500/30", key: "roles.shopkeeper" },
  attendance_officer: { icon: ClipboardCheck, classes: "bg-violet-500/15 text-violet-600 ring-violet-500/30", key: "roles.attendance_officer" },
  customer:      { icon: User,        classes: "bg-muted text-muted-foreground ring-border",          key: "roles.customer" },
};

export function RoleBadges({ roles, size = "md" }: { roles: AppRole[]; size?: "sm" | "md" }) {
  const { t } = useTranslation();
  if (!roles?.length) return null;
  const sz = size === "sm" ? "text-[10px] px-2 py-0.5" : "text-xs px-2.5 py-1";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {roles.map((r) => {
        const m = META[r] ?? { icon: UserCog, classes: "bg-muted text-muted-foreground ring-border", key: r };
        const Icon = m.icon;
        return (
          <Badge
            key={r}
            variant="outline"
            className={`inline-flex items-center gap-1 rounded-full ring-1 border-0 font-medium ${m.classes} ${sz}`}
          >
            <Icon className="h-3 w-3" />
            {t(m.key, { defaultValue: r.replace("_", " ") })}
          </Badge>
        );
      })}
    </div>
  );
}
