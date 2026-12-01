import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Search } from "lucide-react";
import { MembershipBadge } from "@/components/MembershipBadge";
import { ListSkeleton } from "@/components/skeletons/Skeletons";

interface CustomerRow {
  id: string;
  member_code: string;
  full_name: string;
  phone: string | null;
  gender: string | null;
  status: string;
}

export default function Customers() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["customers", debounced],
    queryFn: async () => {
      let q = supabase
        .from("customers")
        .select("id, member_code, full_name, phone, gender, status")
        .order("created_at", { ascending: false })
        .limit(200);
      if (debounced.trim()) {
        q = q.or(
          `full_name.ilike.%${debounced}%,member_code.ilike.%${debounced}%,phone.ilike.%${debounced}%`,
        );
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as CustomerRow[];
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold">{t("customers.title")}</h1>
        <Button asChild><Link to="/app/customers/new"><Plus className="h-4 w-4 me-2" />{t("customers.new")}</Link></Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="ps-9" placeholder={t("common.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <ListSkeleton rows={6} />
          ) : customers.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">—</div>
          ) : (
            <ul className="divide-y">
              {customers.map((c) => (
                <li key={c.id}>
                  <Link to={`/app/customers/${c.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-accent transition-colors">
                    <div className="min-w-0">
                      <div className="font-medium">{c.full_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {c.member_code} · {c.phone ?? "—"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <MembershipBadge customerId={c.id} />
                      <Badge variant={c.status === "active" ? "default" : "secondary"}>
                        {c.status === "active" ? t("customers.active") : t("customers.inactive")}
                      </Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
