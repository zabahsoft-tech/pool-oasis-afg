import { appDate } from '@/lib/dates/calendar';
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default", expired: "secondary", exhausted: "outline", cancelled: "destructive",
};

export default function CustomerMemberships() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data: rows = [] } = useQuery({
    queryKey: ["my-memberships", user?.id],
    queryFn: async () => {
      const { data: c } = await supabase.from("customers").select("id").eq("user_id", user!.id).maybeSingle();
      if (!c) return [];
      const { data } = await supabase
        .from("memberships")
        .select("*, packages(name,color)")
        .eq("customer_id", c.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!user,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t("memberships.history")}</h1>
      {rows.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-muted-foreground">—</CardContent></Card>
      ) : rows.map((m: any) => (
        <Card key={m.id}>
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-medium">
                <span className="h-3 w-3 rounded" style={{ backgroundColor: m.packages?.color }} />
                {m.packages?.name}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {appDate(new Date(m.starts_at))}
                {m.expires_at && ` → ${appDate(new Date(m.expires_at))}`}
                {m.price_paid > 0 && ` · ${m.price_paid} ؋`}
              </div>
            </div>
            <Badge variant={statusVariant[m.status] ?? "outline"}>
              {t(`memberships.status.${m.status}`)}
            </Badge>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
