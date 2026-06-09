import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export default function CustomerDetail() {
  const { id } = useParams();
  const { t } = useTranslation();

  const { data } = useQuery({
    queryKey: ["customer", id],
    queryFn: async () => {
      const [customer, visits] = await Promise.all([
        supabase.from("customers").select("*").eq("id", id!).maybeSingle(),
        supabase
          .from("visits")
          .select("id, entry_time, exit_time, duration_minutes, pool_keys(key_code)")
          .eq("customer_id", id!)
          .order("entry_time", { ascending: false })
          .limit(50),
      ]);
      return { customer: customer.data, visits: visits.data ?? [] };
    },
    enabled: !!id,
  });

  if (!data?.customer) {
    return <div className="text-muted-foreground">{t("common.loading")}</div>;
  }
  const c = data.customer;

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild>
        <Link to="/app/customers"><ArrowRight className="h-4 w-4 me-1 rtl:rotate-180" /> {t("common.back")}</Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>{c.full_name}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <Info label={t("customers.memberCode")} value={c.member_code} />
          <Info label={t("customers.fatherName")} value={c.father_name} />
          <Info label={t("common.phone")} value={c.phone} />
          <Info label={t("customers.gender")} value={c.gender} />
          <Info label={t("customers.nationalId")} value={c.national_id} />
          <Info label={t("customers.emergencyContact")} value={c.emergency_contact} />
          <Info label={t("customers.notes")} value={c.notes} className="md:col-span-3" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("visits.title")}</CardTitle></CardHeader>
        <CardContent>
          {data.visits.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {data.visits.map((v: any) => (
                <li key={v.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <div>{new Date(v.entry_time).toLocaleString()}</div>
                    <div className="text-xs text-muted-foreground">
                      {t("keys.code")}: {v.pool_keys?.key_code ?? "—"}
                    </div>
                  </div>
                  <div className="text-end">
                    {v.exit_time ? (
                      <>
                        <div className="text-xs text-muted-foreground">{new Date(v.exit_time).toLocaleTimeString()}</div>
                        <div className="text-xs">{v.duration_minutes} {t("common.minutes")}</div>
                      </>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-blue-500/10 text-blue-600 px-2 py-0.5 text-xs font-medium">
                        {t("visits.currentInside")}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value, className }: { label: string; value?: string | null; className?: string }) {
  return (
    <div className={className}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value || "—"}</div>
    </div>
  );
}
