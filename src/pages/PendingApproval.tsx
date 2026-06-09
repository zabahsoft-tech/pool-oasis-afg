import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Clock } from "lucide-react";
import { SEO } from "@/components/SEO";

export default function PendingApproval() {
  const { t } = useTranslation();
  const { signOut, tenant } = useAuth();
  const navigate = useNavigate();
  const suspended = tenant?.status === "suspended";

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4">
      <SEO title="Pending approval — AquaPool" description="Your AquaPool account is awaiting approval from your administrator." path="/pending" />
      <h1 className="sr-only">{t("pending.title")}</h1>
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary mb-3">
            <Clock className="h-6 w-6" />
          </div>
          <CardTitle>{t("pending.title")}</CardTitle>
          <CardDescription>{suspended ? t("pending.suspended") : t("pending.body")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <LanguageSwitcher />
          <Button
            variant="outline"
            className="w-full"
            onClick={async () => {
              await signOut();
              navigate("/", { replace: true });
            }}
          >
            {t("nav.signOut")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
