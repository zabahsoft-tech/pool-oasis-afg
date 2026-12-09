import { appDateTime } from '@/lib/dates/calendar';
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function CustomerPurchases() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data: rows = [] } = useQuery({
    queryKey: ["my-purchases", user?.id],
    queryFn: async () => {
      const { data: c } = await supabase.from("customers").select("id").eq("user_id", user!.id).maybeSingle();
      if (!c) return [];
      const { data } = await supabase
        .from("sales")
        .select("id, total, payment_method, status, created_at, sale_items(qty, line_total, kind, products(name), packages(name))")
        .eq("customer_id", c.id)
        .order("created_at", { ascending: false })
        .limit(50);
      return data ?? [];
    },
    enabled: !!user,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t("portal.purchases")}</h1>
      {rows.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-muted-foreground">—</CardContent></Card>
      ) : rows.map((s: any) => (
        <Card key={s.id}>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>{appDateTime(new Date(s.created_at))}</span>
              <div className="flex items-center gap-2">
                <span className={s.status === "voided" ? "line-through text-muted-foreground" : "font-semibold"}>{s.total} ؋</span>
                {s.status === "voided" && <Badge variant="secondary">{t("pos.voided")}</Badge>}
              </div>
            </div>
            <ul className="text-xs text-muted-foreground space-y-1">
              {(s.sale_items ?? []).map((it: any, i: number) => (
                <li key={i} className="flex justify-between">
                  <span>{(it.kind === "product" ? it.products?.name : it.kind === "locker" ? t("lockers.title") : it.packages?.name) ?? "—"} ×{it.qty}</span>
                  <span>{it.line_total} ؋</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
