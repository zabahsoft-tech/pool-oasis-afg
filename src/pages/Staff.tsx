import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const ROLE_TONE: Record<string, string> = {
  tenant_admin: "bg-primary/10 text-primary",
  receptionist: "bg-sky-500/10 text-sky-600",
  shopkeeper: "bg-amber-500/10 text-amber-600",
  super_admin: "bg-rose-500/10 text-rose-600",
  customer: "bg-slate-500/10 text-slate-600",
};

export default function Staff() {
  const { t } = useTranslation();

  const { data = [] } = useQuery({
    queryKey: ["staff"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("id, role, user_id, profiles:user_id(full_name, phone)")
        .neq("role", "customer");
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("nav.staff")}</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("nav.staff")}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {data.map((row: any) => (
                <li key={row.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="font-medium">{row.profiles?.full_name || "—"}</div>
                    <div className="text-xs text-muted-foreground">{row.profiles?.phone || "—"}</div>
                  </div>
                  <Badge className={ROLE_TONE[row.role]} variant="secondary">{row.role}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Staff invite flow (email + password) ships in a follow-up phase.
      </p>
    </div>
  );
}
