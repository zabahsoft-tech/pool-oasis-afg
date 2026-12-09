import { appDateTime } from '@/lib/dates/calendar';
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";

export default function CustomerVisits() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data: rows = [] } = useQuery({
    queryKey: ["my-visits", user?.id],
    queryFn: async () => {
      const { data: c } = await supabase.from("customers").select("id").eq("user_id", user!.id).maybeSingle();
      if (!c) return [];
      const { data } = await supabase
        .from("visits")
        .select("id, entry_time, exit_time, pool_keys(key_code)")
        .eq("customer_id", c.id)
        .order("entry_time", { ascending: false })
        .limit(50);
      return data ?? [];
    },
    enabled: !!user,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t("portal.visits")}</h1>
      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {rows.map((v: any) => {
                const dur = v.exit_time ? Math.round((+new Date(v.exit_time) - +new Date(v.entry_time)) / 60000) : null;
                return (
                  <li key={v.id} className="p-3 flex items-center justify-between text-sm">
                    <div>
                      <div>{appDateTime(new Date(v.entry_time))}</div>
                      <div className="text-xs text-muted-foreground">{t("keys.code")}: {v.pool_keys?.key_code ?? "—"}</div>
                    </div>
                    <div className="text-end">
                      {v.exit_time ? (
                        <>
                          <div>{new Date(v.exit_time).toLocaleTimeString()}</div>
                          <div className="text-xs text-muted-foreground">{dur} {t("common.minutes")}</div>
                        </>
                      ) : (
                        <span className="text-blue-600 text-xs font-medium">{t("visits.currentInside")}</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
