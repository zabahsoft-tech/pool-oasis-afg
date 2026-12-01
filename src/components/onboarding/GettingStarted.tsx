import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Rocket } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";

export function GettingStarted() {
  const { t } = useTranslation();
  const { tenant, user, roles } = useAuth();
  const { data } = useQuery({
    queryKey: ["getting-started", tenant?.id],
    enabled: !!tenant?.id && roles.includes("tenant_admin"),
    queryFn: async () => {
      const head = { count: "exact" as const, head: true };
      const [p, c, s] = await Promise.all([
        supabase.from("packages").select("id", head),
        supabase.from("customers").select("id", head),
        supabase.from("sales").select("id", head),
      ]);
      return { packages: (p.count ?? 0) > 0, customers: (c.count ?? 0) > 0, sales: (s.count ?? 0) > 0 };
    },
  });
  if (!data) return null;
  const items = [
    { key: "verify", done: !!user?.email_confirmed_at, to: "/app/profile" },
    { key: "logo", done: !!tenant?.logo_url, to: "/app/settings" },
    { key: "package", done: data.packages, to: "/app/packages" },
    { key: "customer", done: data.customers, to: "/app/customers" },
    { key: "sale", done: data.sales, to: "/app/pos" },
  ];
  const done = items.filter((i) => i.done).length;
  if (done === items.length) return null;
  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Rocket className="h-4 w-4 text-primary" />{t("onboarding.checklist.title")}
          <span className="ms-auto text-xs font-normal text-muted-foreground">{done}/{items.length}</span>
        </CardTitle>
        <Progress value={(done / items.length) * 100} />
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((i) => (
          <Button key={i.key} asChild variant="ghost" className="h-auto justify-start gap-2 whitespace-normal py-2 text-start">
            <Link to={i.to}>
              {i.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" /> : <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />}
              <span className={i.done ? "line-through text-muted-foreground" : ""}>{t(`onboarding.checklist.${i.key}`)}</span>
            </Link>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
