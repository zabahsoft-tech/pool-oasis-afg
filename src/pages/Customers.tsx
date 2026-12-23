import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Archive, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { customerMatchesView, type CustomerView } from "@/lib/customers/customerView";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MembershipBadge } from "@/components/MembershipBadge";
import { ListSkeleton } from "@/components/skeletons/Skeletons";
import { CustomerArchiveDialog, type ArchivableCustomer } from "@/components/customers/CustomerArchiveDialog";
import { CustomerDeleteDialog, type DeletableCustomer } from "@/components/customers/CustomerDeleteDialog";

interface CustomerRow {
  id: string;
  member_code: string;
  full_name: string;
  phone: string | null;
  gender: string | null;
  status: string;
  signup_pending?: boolean;
  archived_at: string | null;
}

export default function Customers() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [view, setView] = useState<CustomerView>("active");
  const [archiveCustomer, setArchiveCustomer] = useState<ArchivableCustomer | null>(null);
  const [deleteCustomer, setDeleteCustomer] = useState<DeletableCustomer | null>(null);
  const canManage = roles.includes("tenant_admin") || roles.includes("super_admin");

  useEffect(() => {
    const id = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(id);
  }, [search]);

  const { data: customers = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["customers", debounced, view],
    queryFn: async () => {
      let q = supabase
        .from("customers")
        .select("id, member_code, full_name, phone, gender, status, archived_at, signup_pending")
        .order("created_at", { ascending: false })
        .limit(200);
      if (view === "active") q = q.is("archived_at", null);
      if (view === "archived") q = q.not("archived_at", "is", null);
      if (debounced.trim()) {
        q = q.or(`full_name.ilike.%${debounced}%,member_code.ilike.%${debounced}%,phone.ilike.%${debounced}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return ((data ?? []) as CustomerRow[]).filter((customer) => customerMatchesView(customer, view));
    },
  });

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("customers.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("customers.subtitle")}</p>
        </div>
        <Button asChild><Link to="/app/customers/new"><Plus className="h-4 w-4 me-2" />{t("customers.new")}</Link></Button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="ps-9" placeholder={t("customers.searchPlaceholder")} value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <Tabs value={view} onValueChange={(value) => setView(value as CustomerView)}>
          <TabsList className="grid w-full grid-cols-3 lg:w-auto">
            <TabsTrigger value="active">{t("customers.active")}</TabsTrigger>
            <TabsTrigger value="archived">{t("customers.archived")}</TabsTrigger>
            <TabsTrigger value="all">{t("common.all")}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? <ListSkeleton rows={6} /> : isError ? (
            <Alert variant="destructive" className="m-4 w-auto"><AlertDescription className="flex flex-wrap items-center justify-between gap-3">{t("customers.loadError")}<Button variant="outline" size="sm" onClick={() => refetch()}>{t("errors.tryAgain")}</Button></AlertDescription></Alert>
          ) : customers.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">{t("customers.empty")}</div>
          ) : (
            <ul className="divide-y">
              {customers.map((customer) => (
                <li key={customer.id} className="flex items-center gap-2 p-3 transition-colors hover:bg-accent/50 sm:p-4">
                  <Link to={`/app/customers/${customer.id}`} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{customer.full_name}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground"><bdi dir="ltr">{customer.member_code} · {customer.phone ?? "—"}</bdi></div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <MembershipBadge customerId={customer.id} />
                      <Badge variant={customer.archived_at ? "outline" : customer.status === "active" ? "default" : "secondary"}>
                        {customer.archived_at ? t("customers.archived") : customer.status === "active" ? t("customers.active") : customer.signup_pending ? t("customers.pendingApproval") : t("customers.inactive")}
                      </Badge>
                    </div>
                  </Link>
                  {canManage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={t("common.actions")}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild><Link to={`/app/customers/${customer.id}/edit`}><Pencil className="h-4 w-4 me-2" />{t("common.edit")}</Link></DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setArchiveCustomer(customer)}><Archive className="h-4 w-4 me-2" />{customer.archived_at ? t("customers.archive.restore") : t("customers.archive.action")}</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onSelect={() => setDeleteCustomer(customer)}><Trash2 className="h-4 w-4 me-2" />{t("customers.delete.action")}</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <CustomerArchiveDialog customer={archiveCustomer} onClose={() => setArchiveCustomer(null)} />
      <CustomerDeleteDialog customer={deleteCustomer} onClose={() => setDeleteCustomer(null)} onDeleted={() => setDeleteCustomer(null)} />
    </div>
  );
}
