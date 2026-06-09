import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Building2 } from "lucide-react";

const TONE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  active: "bg-emerald-500/10 text-emerald-600",
  suspended: "bg-rose-500/10 text-rose-600",
};

export default function SuperAdmin() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const { data: tenants = [] } = useQuery({
    queryKey: ["all-tenants"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("id, name, city, phone, email, status, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "active" | "suspended" | "pending" }) => {
      const { error } = await supabase.from("tenants").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Updated"); qc.invalidateQueries({ queryKey: ["all-tenants"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const groups = {
    pending: tenants.filter((t) => t.status === "pending"),
    active: tenants.filter((t) => t.status === "active"),
    suspended: tenants.filter((t) => t.status === "suspended"),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("superAdmin.title")}</h1>
          <p className="text-sm text-muted-foreground">{tenants.length} total</p>
        </div>
      </div>

      {(["pending", "active", "suspended"] as const).map((group) => (
        <Card key={group}>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              {t(`superAdmin.${group}`)} <span className="text-muted-foreground text-sm">({groups[group].length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {groups[group].length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              <ul className="divide-y">
                {groups[group].map((tn) => (
                  <li key={tn.id} className="flex items-center justify-between gap-3 py-3 flex-wrap">
                    <div>
                      <div className="font-medium">{tn.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {tn.city || "—"} · {tn.phone || tn.email || "—"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={TONE[tn.status]} variant="secondary">{tn.status}</Badge>
                      {tn.status !== "active" && (
                        <Button size="sm" onClick={() => setStatus.mutate({ id: tn.id, status: "active" })}>
                          {tn.status === "suspended" ? t("superAdmin.reactivate") : t("superAdmin.approve")}
                        </Button>
                      )}
                      {tn.status === "active" && (
                        <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: tn.id, status: "suspended" })}>
                          {t("superAdmin.suspend")}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
