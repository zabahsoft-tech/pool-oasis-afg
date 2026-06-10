import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { Pencil, KeyRound, UserMinus, ShieldOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useEffect } from "react";

const ROLE_TONE: Record<string, string> = {
  tenant_admin: "bg-primary/10 text-primary",
  receptionist: "bg-sky-500/10 text-sky-600",
  shopkeeper: "bg-amber-500/10 text-amber-600",
  super_admin: "bg-rose-500/10 text-rose-600",
  customer: "bg-slate-500/10 text-slate-600",
};

interface StaffRow {
  id: string;
  user_id: string;
  role: string;
  profiles: {
    full_name: string | null;
    phone: string | null;
    avatar_url: string | null;
    active: boolean;
  } | null;
}

export default function Staff() {
  const { t } = useTranslation();
  const { roles, user } = useAuth();
  const qc = useQueryClient();
  const isAdmin = roles.includes("tenant_admin");
  const [editing, setEditing] = useState<StaffRow | null>(null);

  const { data = [] } = useQuery({
    queryKey: ["staff"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("id, role, user_id, profiles:user_id(full_name, phone, avatar_url, active)")
        .neq("role", "customer");
      if (error) throw error;
      return (data ?? []) as unknown as StaffRow[];
    },
  });

  const toggleActive = useMutation({
    mutationFn: async (row: StaffRow) => {
      const { error } = await (supabase.rpc as any)("admin_set_staff_active", {
        _user_id: row.user_id, _active: !(row.profiles?.active ?? true),
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Updated"); qc.invalidateQueries({ queryKey: ["staff"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (row: StaffRow) => {
      const { error } = await (supabase.rpc as any)("admin_remove_staff", { _user_id: row.user_id });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Staff role removed"); qc.invalidateQueries({ queryKey: ["staff"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const resetPassword = async (row: StaffRow) => {
    const email = window.prompt("Enter the staff member's email to send a password reset link:");
    if (!email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth`,
    });
    if (error) toast.error(error.message);
    else toast.success("Reset email sent");
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("nav.staff")}</h1>
      <Card>
        <CardHeader><CardTitle className="text-base">{t("nav.staff")}</CardTitle></CardHeader>
        <CardContent>
          {data.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="divide-y">
              {data.map((row) => (
                <li key={row.id} className="flex items-center justify-between py-3 gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <StaffAvatar userId={row.user_id} path={row.profiles?.avatar_url ?? null} name={row.profiles?.full_name ?? null} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{row.profiles?.full_name || "—"}</div>
                      <div className="text-xs text-muted-foreground">{row.profiles?.phone || "—"}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={ROLE_TONE[row.role]} variant="secondary">{row.role}</Badge>
                    {row.profiles?.active === false && <Badge variant="outline">Suspended</Badge>}
                    {isAdmin && row.role !== "super_admin" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
                          <Pencil className="h-4 w-4 me-1" />Edit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => toggleActive.mutate(row)}>
                          {row.profiles?.active === false
                            ? <><ShieldCheck className="h-4 w-4 me-1" />Activate</>
                            : <><ShieldOff className="h-4 w-4 me-1" />Suspend</>}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => resetPassword(row)}>
                          <KeyRound className="h-4 w-4 me-1" />Reset
                        </Button>
                        {row.user_id !== user?.id && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="ghost" className="text-destructive">
                                <UserMinus className="h-4 w-4 me-1" />Remove
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Remove staff?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This revokes the {row.role} role from {row.profiles?.full_name}. Their account is not deleted.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => remove.mutate(row)}>Remove</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit staff profile</DialogTitle></DialogHeader>
          {editing && (
            <ProfileForm
              userId={editing.user_id}
              ownerId={editing.user_id}
              isAdminView
              onSaved={() => { setEditing(null); qc.invalidateQueries({ queryKey: ["staff"] }); }}
            />
          )}
          <DialogFooter />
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
