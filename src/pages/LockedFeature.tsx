import { useSearchParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function LockedFeature() {
  const { t } = useTranslation();
  const [sp] = useSearchParams();
  const key = sp.get("f") || "";
  return (
    <div className="max-w-md mx-auto mt-12">
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-semibold">{t("locked.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("locked.body", { feature: t(`features.${key}`, { defaultValue: key }) })}
          </p>
          <Button asChild>
            <Link to="/app/wallet">{t("locked.cta")}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
