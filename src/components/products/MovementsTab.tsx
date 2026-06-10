import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function MovementsTab() {
  const { t } = useTranslation();
  const { data = [], isLoading } = useQuery({
    queryKey: ["stock_movements", "recent"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stock_movements")
        .select("*, products(name), suppliers(name)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <Card>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground">{t("common.loading")}</div>
        ) : data.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">{t("products.history.empty")}</div>
        ) : (
          <ul className="divide-y text-sm">
            {data.map((m: any) => (
              <li key={m.id} className="p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary">{t(`products.history.kinds.${m.kind}`)}</Badge>
                    <span className="font-medium truncate">{m.products?.name ?? "—"}</span>
                    <span className={`font-mono font-semibold ${
                      Number(m.qty) > 0 ? "text-emerald-600" : "text-destructive"
                    }`}>
                      {Number(m.qty) > 0 ? `+${m.qty}` : m.qty}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {[
                      m.reason, m.note, m.suppliers?.name,
                      m.reference && `Ref: ${m.reference}`,
                    ].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <div className="text-right text-xs text-muted-foreground shrink-0">
                  <div>{new Date(m.created_at).toLocaleString()}</div>
                  {m.balance_after != null && <div>= {m.balance_after}</div>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
