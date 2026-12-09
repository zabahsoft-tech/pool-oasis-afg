import { appDate } from '@/lib/dates/calendar';
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListSkeleton } from "@/components/skeletons/Skeletons";
import { SellMembershipDialog } from "@/components/SellMembershipDialog";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

const statuses = ["active", "expired", "exhausted", "cancelled"] as const;

export default function Memberships() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<(typeof statuses)[number]>("active");

  const { data = [], isLoading } = useQuery({
    queryKey: ["memberships", status],
    queryFn: async () => {
      await (supabase.rpc as any)("expire_stale_memberships");
      const { data, error } = await supabase
        .from("memberships")
        .select("id, customer_id, package_id, starts_at, expires_at, entries_total, entries_used, price_paid, status, customers(full_name, member_code), packages(name, color)")
        .eq("status", status)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">{t("memberships.title")}</h1><SellMembershipDialog trigger={<Button><Plus className="h-4 w-4 me-2" />{t("memberships.sell")}</Button>} /></div>

      <Tabs value={status} onValueChange={(v) => setStatus(v as any)}>
        <TabsList className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:w-auto">
          {statuses.map((s) => (
            <TabsTrigger key={s} value={s}>{t(`memberships.status.${s}`)}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <ListSkeleton rows={6} />
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {data.map((m: any) => {
                const remaining = m.entries_total != null
                  ? `${m.entries_total - m.entries_used}/${m.entries_total}`
                  : "—";
                return (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <Link to={`/app/customers/${m.customer_id}`} className="font-medium hover:underline">
                        {m.customers?.full_name ?? "—"}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        {m.customers?.member_code} · {m.packages?.name}
                      </div>
                    </div>
                    <div className="text-end text-sm">
                      <bdi dir="ltr" className="block font-medium">{m.price_paid} ؋</bdi>
                      <div className="text-xs text-muted-foreground">
                        {t("memberships.entries")}: <bdi dir="ltr">{remaining}</bdi>
                        {m.expires_at && <> · <bdi dir="ltr">{appDate(new Date(m.expires_at))}</bdi></>}
                      </div>
                    </div>
                    <Badge className="ms-2" variant={m.status === "active" ? "default" : "secondary"}>
                      {t(`memberships.status.${m.status}`)}
                    </Badge>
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
