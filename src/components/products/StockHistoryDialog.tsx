import { appDateTime } from '@/lib/dates/calendar';
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

export function StockHistoryDialog({
  product, open, onOpenChange,
}: { product: any | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useTranslation();

  const { data = [], isLoading } = useQuery({
    enabled: open && !!product,
    queryKey: ["stock_movements", product?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stock_movements")
        .select("*, suppliers(name)")
        .eq("product_id", product.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("products.history.title")} — {product?.name}</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="p-6 text-center text-muted-foreground">{t("common.loading")}</div>
        ) : data.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground">{t("products.history.empty")}</div>
        ) : (
          <div className="max-h-[60vh] overflow-auto">
            <ul className="divide-y text-sm">
              {data.map((m: any) => (
                <li key={m.id} className="py-2 flex flex-wrap items-center justify-between gap-3 text-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{t(`products.history.kinds.${m.kind}`)}</Badge>
                      <bdi dir="ltr" className={`font-mono font-semibold ${
                        Number(m.qty) > 0 ? "text-emerald-600" : "text-destructive"
                      }`}>
                        {Number(m.qty) > 0 ? `+${m.qty}` : m.qty}
                      </bdi>
                      {m.unit_cost != null && (
                        <bdi dir="ltr" className="text-xs text-muted-foreground">@ {m.unit_cost} ؋</bdi>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {[
                        m.reason,
                        m.note,
                        m.suppliers?.name,
                        m.reference && `Ref: ${m.reference}`,
                      ].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <div className="ms-auto text-end text-xs text-muted-foreground shrink-0">
                    <div><bdi>{appDateTime(new Date(m.created_at))}</bdi></div>
                    {m.balance_after != null && <div><bdi dir="ltr">= {m.balance_after}</bdi></div>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
