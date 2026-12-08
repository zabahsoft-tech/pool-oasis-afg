import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ProfileForm } from "@/components/profile/ProfileForm";
import {
  AddUserDialog, callAdmin, type AccountingAccess, type UserRow,
} from "@/components/admin/TenantUsersTab";
import { Mail, Pencil, ShieldCheck, ShieldOff, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { PlanLimitNotice } from "@/components/billing/PlanLimitNotice";

const STAFF_ROLES: UserRow["role"][] = ["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"];
const ACCOUNTING_ACCESS: AccountingAccess[] = ["none", "view", "manage"];

export default function Staff() {
  const { t, i18n } = useTranslation();
  const { roles, user, tenant, refresh } = useAuth();
  const qc = useQueryClient();
  const isAdmin = roles.includes("tenant_admin") || roles.includes("super_admin");
  const [editing, setEditing] = useState<UserRow | null>(null);
  const tenantId = tenant?.id;
  const queryKey = ["staff", tenantId];

  const { data = [], isLoading, error, refetch } = useQuery({
    queryKey,
    enabled: !!tenantId,
    queryFn: async () => {
      const result = await callAdmin({ action: "list", tenant_id: tenantId });
      return result.users ?? [];
    },
  });

  const errorText = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    return t(`superAdmin.users.errors.${message}`, message);
  };
  const invalidate = () => qc.invalidateQueries({ queryKey });
  const mutationOptions = {
    onSuccess: invalidate,
    onError: (error: unknown) => toast.error(errorText(error)),
  };

  const toggleActive = useMutation({
    mutationFn: (row: UserRow) => callAdmin({
      action: "set_active", tenant_id: tenantId, user_id: row.user_id, active: !row.active,
    }),
    ...mutationOptions,
    onSuccess: () => {
      toast.success(t("superAdmin.users.statusUpdated", "Account status updated"));
      invalidate();
    },
  });

  const setRole = useMutation({
    mutationFn: ({ row, role }: { row: UserRow; role: UserRow["role"] }) => callAdmin({
      action: "set_role", tenant_id: tenantId, user_id: row.user_id, role,
    }),
    ...mutationOptions,
  });

  const setAccounting = useMutation({
    mutationFn: ({ row, access }: { row: UserRow; access: AccountingAccess }) => callAdmin({
      action: "set_accounting", tenant_id: tenantId, user_id: row.user_id, accounting_access: access,
    }),
    ...mutationOptions,
    onSuccess: (_result, variables) => {
      toast.success(t("superAdmin.users.accountingUpdated", "Accounting access updated"));
      invalidate();
      if (variables.row.user_id === user?.id) refresh();
    },
  });

  const remove = useMutation({
    mutationFn: (row: UserRow) => callAdmin({
      action: "remove", tenant_id: tenantId, user_id: row.user_id,
    }),
    ...mutationOptions,
    onSuccess: () => {
      toast.success(t("superAdmin.users.removed", "User removed"));
      invalidate();
    },
  });

  const resetPassword = useMutation({
    mutationFn: (row: UserRow) => callAdmin({
      action: "reset_password_email", tenant_id: tenantId, user_id: row.user_id,
    }),
    onSuccess: () => toast.success(t("superAdmin.users.resetSent", "Reset email sent")),
    onError: (error: unknown) => toast.error(errorText(error)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("nav.staff")}</h1>

        </div>
        {isAdmin && tenantId && <AddUserDialog tenantId={tenantId} onCreated={invalidate} />}
      </div>

      <PlanLimitNotice resource="staff" />

      <Card>
        <CardHeader><CardTitle className="text-base">{t("staffPage.accounts", "Staff accounts")}</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">{[1, 2, 3].map((n) => <Skeleton key={n} className="h-24 w-full" />)}</div>
          ) : error ? (
            <div className="space-y-3 py-8 text-center">
              <p className="text-sm text-destructive">{errorText(error)}</p>
              <Button variant="outline" onClick={() => refetch()}>{t("staffPage.retry")}</Button>
            </div>
          ) : data.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("superAdmin.users.empty", "No staff users yet.")}</p>
          ) : (
            <Table dir={i18n.dir()}>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("profile.fullName", "Full name")}</TableHead>
                  <TableHead>{t("superAdmin.users.roleLabel", "Role")}</TableHead>
                  <TableHead>{t("common.status", "Status")}</TableHead>
                  <TableHead>{t("superAdmin.users.accountingLabel", "Accounting access")}</TableHead>
                  {isAdmin && <TableHead>{t("common.actions", "Actions")}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
              {data.map((row) => {
                const isSelf = row.user_id === user?.id;
                return (
                  <TableRow key={row.user_id}>
                    <TableCell className="min-w-48">
                      <div className="flex min-w-0 items-center gap-3">
                        <StaffAvatar userId={row.user_id} path={row.avatar_url ?? null} name={row.full_name || row.email} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{row.full_name || row.email || "—"}</div>
                          <div className="truncate text-xs text-muted-foreground"><bdi>{row.email || row.phone || "—"}</bdi></div>
                          {row.phone && <div className="text-xs text-muted-foreground"><bdi>{row.phone}</bdi></div>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{t(`superAdmin.users.role.${row.role}`, row.role)}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={row.active ? "secondary" : "outline"}>
                        {row.active ? t("common.active", "Active") : t("common.inactive", "Inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{t(`superAdmin.users.accounting.${row.role === "tenant_admin" ? "manage" : row.accounting_access}`, row.accounting_access)}</Badge>
                    </TableCell>

                    {isAdmin && (
                      <TableCell className="min-w-80">
                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          dir={i18n.dir()}
                          value={row.role}
                          disabled={isSelf || setRole.isPending}
                          onValueChange={(role: UserRow["role"]) => setRole.mutate({ row, role })}
                        >
                          <SelectTrigger className="h-9 w-[160px]" aria-label={t("superAdmin.users.roleLabel", "Role")}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STAFF_ROLES.map((role) => (
                              <SelectItem key={role} value={role}>{t(`superAdmin.users.role.${role}`, role)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Select
                          dir={i18n.dir()}
                          value={row.role === "tenant_admin" ? "manage" : row.accounting_access}
                          disabled={row.role === "tenant_admin" || setAccounting.isPending}
                          onValueChange={(access: AccountingAccess) => setAccounting.mutate({ row, access })}
                        >
                          <SelectTrigger className="h-9 w-[175px]" aria-label={t("superAdmin.users.accountingLabel", "Accounting access")}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ACCOUNTING_ACCESS.map((access) => (
                              <SelectItem key={access} value={access}>{t(`superAdmin.users.accounting.${access}`, access)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
                          <Pencil className="me-1 h-4 w-4" />{t("common.edit", "Edit")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={toggleActive.isPending || (isSelf && row.active)}
                          title={isSelf && row.active ? t("superAdmin.users.errors.cannot_deactivate_self", "You cannot deactivate your own account.") : undefined}
                          onClick={() => toggleActive.mutate(row)}
                        >
                          {row.active
                            ? <><ShieldOff className="me-1 h-4 w-4" />{t("staffPage.deactivate", "Deactivate")}</>
                            : <><ShieldCheck className="me-1 h-4 w-4" />{t("staffPage.activate", "Activate")}</>}
                        </Button>
                        <Button size="sm" variant="outline" disabled={resetPassword.isPending} onClick={() => resetPassword.mutate(row)}>
                          <Mail className="me-1 h-4 w-4" />{t("superAdmin.users.sendReset", "Send reset")}
                        </Button>
                        {!isSelf && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="ghost" className="text-destructive">
                                <UserMinus className="me-1 h-4 w-4" />{t("common.remove", "Remove")}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{t("superAdmin.users.removeTitle", "Remove user from tenant?")}</AlertDialogTitle>
                                <AlertDialogDescription>
                                  {t("superAdmin.users.removeDesc", "{{name}} will lose access to this tenant. Their account is kept.", { name: row.full_name || row.email })}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{t("common.cancel", "Cancel")}</AlertDialogCancel>
                                <AlertDialogAction onClick={() => remove.mutate(row)}>{t("common.remove", "Remove")}</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{t("staffPage.editProfile", "Edit staff profile")}</DialogTitle></DialogHeader>
          {editing && (
            <ProfileForm
              userId={editing.user_id}
              ownerId={editing.user_id}
              isAdminView
              onSaved={() => { setEditing(null); invalidate(); }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StaffAvatar({ userId, path, name }: { userId: string; path: string | null; name: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!path) { setUrl(null); return; }
      const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
      if (!cancelled) setUrl(data?.signedUrl ?? null);
    })();
    return () => { cancelled = true; };
  }, [path, userId]);
  const initials = (name ?? "?").trim().split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  return (
    <Avatar>
      {url ? <AvatarImage src={url} alt="" /> : null}
      <AvatarFallback>{initials || "?"}</AvatarFallback>
    </Avatar>
  );
}
