import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomerProfileForm } from "@/components/profile/CustomerProfileForm";
import { ListSkeleton } from "@/components/skeletons/Skeletons";

export default function CustomerEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: customer, isLoading } = useQuery({
    queryKey: ["customer-edit", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("id, full_name, member_code")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) return <ListSkeleton rows={8} />;
  if (!customer) return <div className="p-8 text-center text-muted-foreground">404</div>;

  return (
    <div className="w-full space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to={`/app/customers/${customer.id}`} aria-label={t("common.back")}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold"><Pencil className="h-6 w-6 text-primary" />{t("customers.cx.edit")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{customer.full_name} · <bdi dir="ltr">{customer.member_code}</bdi></p>
          </div>
        </div>
        <Button variant="outline" asChild><Link to={`/app/customers/${customer.id}`}>{t("common.cancel")}</Link></Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("customers.cx.editTitle")}</CardTitle>
          <CardDescription>{t("customers.cx.editHint")}</CardDescription>
        </CardHeader>
        <CardContent>
          <CustomerProfileForm
            customerId={customer.id}
            isAdminView
            onSaved={() => navigate(`/app/customers/${customer.id}`)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
