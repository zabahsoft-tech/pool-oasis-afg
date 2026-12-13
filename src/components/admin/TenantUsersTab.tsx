import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone } from "@/lib/phone";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth/AuthContext";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, Mail, Plus, Trash2, UserPlus } from "lucide-react";
import { usePlanBilling } from "@/hooks/usePlanBilling";
import { isLimitReached } from "@/lib/billing";
import { PlanLimitNotice } from "@/components/billing/PlanLimitNotice";
import { LOGIN_ROLES, hasLogin, type HrStaffRole, type LoginRole } from "@/lib/staff/login";

const STAFF_ROLES = LOGIN_ROLES;
const ACCOUNTING_ACCESS = ["none", "view", "manage"] as const;
type StaffRole = LoginRole;
export type AccountingAccess = (typeof ACCOUNTING_ACCESS)[number];

export type UserRow = {
  user_id: string;
  email: string | null;
  full_name: string;
  phone: string;
  avatar_url?: string | null;
  active: boolean;
  role: HrStaffRole;
  accounting_access: AccountingAccess;
  created_at: string;
};

const MIN_PASSWORD_LENGTH = 8;

type AdminResponse = {
  users?: UserRow[];
  ok?: boolean;
  user_id?: string;
  email?: string;
  error?: unknown;
  code?: string;
};

type FunctionErrorContext = {
  json?: () => Promise<unknown>;
  text?: () => Promise<string>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const adminErrorText = (value: unknown) => (typeof value === "string" ? value : "request_failed");

const passwordIssue = (password: string) => {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      key: "superAdmin.users.passwordTooShort",
      fallback: "Use at least 8 characters.",
    };
  }
  return null;
};

const generateSecurePassword = () => {
  const groups = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%&*?-"];
  const all = groups.join("");
  const bytes = new Uint32Array(18);
  crypto.getRandomValues(bytes);
  const chars = groups.map((group, i) => group[bytes[i] % group.length]);
  for (let i = chars.length; i < bytes.length; i += 1) {
    chars.push(all[bytes[i] % all.length]);
  }
  return chars.sort(() => crypto.getRandomValues(new Uint32Array(1))[0] - 2 ** 31).join("");
};

export async function callAdmin(body: Record<string, unknown>): Promise<AdminResponse> {
  const { data, error } = await supabase.functions.invoke("admin-users", { body });
  if (error) {
    // Try to extract the actual error message from the response body
    let msg = error.message;
    const ctx = (error as { context?: FunctionErrorContext }).context;
    if (ctx && typeof ctx.json === "function") {
      try {
        const parsed = await ctx.json();
        if (isRecord(parsed) && parsed.error) {
          msg = typeof parsed.error === "string" ? parsed.error : JSON.stringify(parsed.error);
        }
      } catch {
        try {
          const txt = typeof ctx.text === "function" ? await ctx.text() : "";
          if (txt) msg = txt;
        } catch {
          /* noop */
        }
      }
    }
    throw new Error(msg);
  }
  if (isRecord(data) && data.error && data.code !== "weak_password") {
    throw new Error(adminErrorText(data.error));
  }
  return data;
}

export function TenantUsersTab({ tenantId }: { tenantId: string }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-tenant-users", tenantId],
    queryFn: async () => {
      const res = await callAdmin({ action: "list", tenant_id: tenantId });
      return (res.users ?? []) as UserRow[];
    },
  });

  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ["admin-tenant-users", tenantId] }),
    qc.invalidateQueries({ queryKey: ["tenant-billing", tenantId] }),
  ]);

  const setRole = useMutation({
    mutationFn: (v: { user_id: string; role: StaffRole }) =>
      callAdmin({ action: "set_role", tenant_id: tenantId, ...v }),
    onSuccess: () => {
      toast.success(t("common.saved"));
      invalidate();
    },
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });

  const setActive = useMutation({
    mutationFn: (v: { user_id: string; active: boolean }) =>
      callAdmin({ action: "set_active", tenant_id: tenantId, ...v }),
    onSuccess: () => {
      toast.success(t("superAdmin.users.statusUpdated", "Account status updated"));
      invalidate();
    },
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });

  const setAccounting = useMutation({
    mutationFn: (v: { user_id: string; accounting_access: AccountingAccess }) =>
      callAdmin({ action: "set_accounting", tenant_id: tenantId, ...v }),
    onSuccess: () => {
      toast.success(t("superAdmin.users.accountingUpdated", "Accounting access updated"));
      invalidate();
    },
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });

  const remove = useMutation({
    mutationFn: (user_id: string) => callAdmin({ action: "remove", tenant_id: tenantId, user_id }),
    onSuccess: () => {
      toast.success(t("superAdmin.users.removed", "User removed"));
      invalidate();
    },
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });

  const sendReset = useMutation({
    mutationFn: (user_id: string) =>
      callAdmin({ action: "reset_password_email", tenant_id: tenantId, user_id }),
    onSuccess: () => toast.success(t("superAdmin.users.resetSent", "Reset email sent")),
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });

  return (
    <div className="space-y-3 pt-2">
      <div className="flex justify-end">
        <AddUserDialog tenantId={tenantId} onCreated={invalidate} />
      </div>

      {isLoading ? (
        <div className="space-y-2">{[1, 2, 3].map((n) => <Skeleton key={n} className="h-24 w-full" />)}</div>
      ) : !data || data.length === 0 ? (
        <div className="text-sm text-muted-foreground p-4 border rounded-md text-center">
          {t("superAdmin.users.empty", "No staff users yet.")}
        </div>
      ) : (
        <ul className="divide-y border rounded-md">
          {data.map((u) => (
            <li key={u.user_id} className="p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{u.full_name || u.email || "—"}</div>
                  <div className="text-xs text-muted-foreground truncate"><bdi dir="ltr">{u.email}</bdi></div>
                  {u.phone && <div className="text-xs text-muted-foreground"><bdi dir="ltr">{u.phone}</bdi></div>}
                </div>
                <Badge variant={u.active ? "secondary" : "outline"}>
                  {u.active ? t("common.active", "Active") : t("common.inactive", "Inactive")}
                </Badge>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {!hasLogin(u.role) && <Badge variant="outline">{t("staffPage.noLogin", "No login")}</Badge>}
                {hasLogin(u.role) && <Select
                  dir={i18n.dir()}
                  value={u.role}
                  disabled={setRole.isPending || u.user_id === user?.id}
                  onValueChange={(v) =>
                    setRole.mutate({ user_id: u.user_id, role: v as StaffRole })
                  }
                >
                  <SelectTrigger className="h-8 w-[160px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STAFF_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {t(`superAdmin.users.role.${r}`, r)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>}

                {hasLogin(u.role) && <Select
                  dir={i18n.dir()}
                  value={u.role === "tenant_admin" ? "manage" : u.accounting_access}
                  disabled={u.role === "tenant_admin" || setAccounting.isPending}
                  onValueChange={(v) =>
                    setAccounting.mutate({ user_id: u.user_id, accounting_access: v as AccountingAccess })
                  }
                >
                  <SelectTrigger className="h-8 w-[170px]" aria-label={t("superAdmin.users.accountingLabel", "Accounting access")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCOUNTING_ACCESS.map((access) => (
                      <SelectItem key={access} value={access}>
                        {t(`superAdmin.users.accounting.${access}`, access)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>}

                <div className="flex items-center gap-1 text-xs">
                  <Switch
                    checked={u.active}
                    disabled={setActive.isPending || u.user_id === user?.id}
                    onCheckedChange={(v) => setActive.mutate({ user_id: u.user_id, active: v })}
                  />
                  <span className="text-muted-foreground">{t("common.active", "Active")}</span>
                </div>

                  <div className="ms-auto flex flex-wrap justify-end gap-1">
                  {hasLogin(u.role) ? <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => sendReset.mutate(u.user_id)}
                    disabled={sendReset.isPending}
                  >
                    <Mail className="h-3 w-3 me-1" />
                    {t("superAdmin.users.sendReset", "Send reset")}
                  </Button>
                  <SetPasswordDialog tenantId={tenantId} userId={u.user_id} />
                  </> : <GiveLoginDialog tenantId={tenantId} userId={u.user_id} name={u.full_name} onDone={invalidate} />}
                  {u.user_id !== user?.id && <RemoveButton
                    onConfirm={() => remove.mutateAsync(u.user_id)}
                    name={u.full_name || u.email || ""}
                  />}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AddUserDialog({ tenantId, onCreated }: { tenantId: string; onCreated: () => void }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<StaffRole>("receptionist");
  const [accountingAccess, setAccountingAccess] = useState<AccountingAccess>("none");
  const [show, setShow] = useState(false);
  const [canSignIn, setCanSignIn] = useState(true);
  const issue = canSignIn ? passwordIssue(password) : null;
  const { data: billing } = usePlanBilling(tenantId);
  // Staff without a login do not use a place in the plan.
  const staffLimitReached = !!billing && (
    billing.read_only || (canSignIn && isLimitReached(billing.staff_used, billing.staff_cap))
  );

  const create = useMutation({
    mutationFn: async () =>
      canSignIn ? await callAdmin({
        action: "create",
        tenant_id: tenantId,
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        phone: normalizePhone(phone),
        role,
        accounting_access: role === "tenant_admin" ? "manage" : accountingAccess,
      }) : await callAdmin({
        action: "create_employee",
        tenant_id: tenantId,
        full_name: fullName.trim(),
        phone: normalizePhone(phone),
      }),
    onSuccess: (res) => {
      if (res?.code === "weak_password") {
        toast.error(adminErrorText(res.error));
        return;
      }
      toast.success(canSignIn ? t("superAdmin.users.created", "User created") : t("staffPage.employeeCreated", "Staff member added"));
      setOpen(false);
      setCanSignIn(true);
      setEmail("");
      setPassword("");
      setFullName("");
      setPhone("");
      setRole("receptionist");
      setAccountingAccess("none");
      onCreated();
    },
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!create.isPending) setOpen(next); }}>
      <DialogTrigger asChild>
        <Button size="sm">
          <UserPlus className="h-4 w-4 me-1" />
          {t("staffPage.add", "Add staff")}
        </Button>
      </DialogTrigger>
      <DialogContent dir={i18n.dir()} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("staffPage.add", "Add staff")}</DialogTitle>
        </DialogHeader>
        {canSignIn && <PlanLimitNotice resource="staff" tenantId={tenantId} />}
        {billing?.read_only && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {t("billing.expiredReadOnly")}
          </p>
        )}
        <form onSubmit={(event) => { event.preventDefault(); if (!create.isPending && !issue) create.mutate(); }} className="space-y-3">
          <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
            <div className="space-y-1">
              <Label htmlFor="staff-can-sign-in" className="text-sm">{t("staffPage.canSignIn", "Can sign in to the system")}</Label>
              <p className="text-xs text-muted-foreground">{t("staffPage.canSignInHint", "Turn this off for staff who only need salary, payments and attendance.")}</p>
            </div>
            <Switch id="staff-can-sign-in" checked={canSignIn} onCheckedChange={setCanSignIn} />
          </div>
          {!canSignIn && <p className="text-xs text-muted-foreground">{t("staffPage.noLoginHint")}</p>}
          {canSignIn && <><div className="space-y-1">
            <Label htmlFor="staff-email" className="text-xs">{t("common.email", "Email")}</Label>
            <Input id="staff-email" dir="ltr" required maxLength={255} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="staff-password" className="text-xs">{t("common.password", "Password")}</Label>
            <div className="relative">
              <Input
                id="staff-password"
                dir="ltr"
                className="pe-10"
                autoComplete="new-password"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                maxLength={200}
                minLength={MIN_PASSWORD_LENGTH}
              />
              <Button
                type="button" variant="ghost" size="icon"
                aria-label={t(show ? "staffPage.hidePassword" : "staffPage.showPassword")}
                onClick={() => setShow((s) => !s)}
                className="absolute end-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className={issue ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                {issue
                  ? t(issue.key, issue.fallback)
                  : t(
                      "superAdmin.users.passwordHint",
                      "At least 12 characters with uppercase, lowercase, a number, and a symbol.",
                    )}
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setPassword(generateSecurePassword())}
              >
                {t("superAdmin.users.generatePassword", "Generate")}
              </Button>
            </div>
          </div></>}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="staff-name" className="text-xs">{t("profile.fields.fullName")}</Label>
              <Input id="staff-name" dir="auto" maxLength={120} required={!canSignIn} value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="staff-phone" className="text-xs">{t("common.phone")}</Label>
              <PhoneInput id="staff-phone" dir="ltr" type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          {canSignIn && <><div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">{t("superAdmin.users.roleLabel", "Role")}</Label>
              <Select dir={i18n.dir()} value={role} onValueChange={(v) => setRole(v as StaffRole)}>
                <SelectTrigger aria-label={t("superAdmin.users.roleLabel", "Role")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAFF_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {t(`superAdmin.users.role.${r}`, r)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("superAdmin.users.accountingLabel", "Accounting access")}</Label>
              <Select
                dir={i18n.dir()}
                value={role === "tenant_admin" ? "manage" : accountingAccess}
                disabled={role === "tenant_admin"}
                onValueChange={(v) => setAccountingAccess(v as AccountingAccess)}
              >
                <SelectTrigger aria-label={t("superAdmin.users.accountingLabel", "Accounting access")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNTING_ACCESS.map((access) => (
                    <SelectItem key={access} value={access}>
                      {t(`superAdmin.users.accounting.${access}`, access)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("superAdmin.users.accountingHint", "View only allows financial reports. Full management also allows POS, payments, and expenses.")}
          </p></>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={create.isPending} onClick={() => setOpen(false)}>
            {t("common.cancel", "Cancel")}
          </Button>
          <Button type="submit" disabled={create.isPending || staffLimitReached || (canSignIn ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !!issue : !fullName.trim())}>
            <Plus className="h-4 w-4 me-1" />
            {t("common.create", "Create")}
          </Button>
        </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GiveLoginDialog({ tenantId, userId, name, onDone }: { tenantId: string; userId: string; name: string; onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("receptionist");
  const [accountingAccess, setAccountingAccess] = useState<AccountingAccess>("none");
  const issue = passwordIssue(password);
  const { data: billing } = usePlanBilling(tenantId);
  const blocked = !!billing && (billing.read_only || isLimitReached(billing.staff_used, billing.staff_cap));
  const save = useMutation({
    mutationFn: async () => await callAdmin({
      action: "grant_login", tenant_id: tenantId, user_id: userId, email: email.trim(), password, role,
      accounting_access: role === "tenant_admin" ? "manage" : accountingAccess,
    }),
    onSuccess: (res) => {
      if (res?.code === "weak_password") { toast.error(adminErrorText(res.error)); return; }
      toast.success(t("staffPage.loginGiven", "Login created"));
      setOpen(false); setEmail(""); setPassword("");
      onDone();
    },
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!save.isPending) setOpen(next); }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><KeyRound className="h-3 w-3 me-1" />{t("staffPage.giveLogin", "Give login")}</Button>
      </DialogTrigger>
      <DialogContent dir={i18n.dir()} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("staffPage.giveLoginTitle", { name })}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">{t("staffPage.giveLoginHint")}</p>
        <PlanLimitNotice resource="staff" tenantId={tenantId} />
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (!save.isPending && !issue && !blocked) save.mutate(); }}>
          <div className="space-y-1">
            <Label htmlFor="login-email" className="text-xs">{t("common.email", "Email")}</Label>
            <Input id="login-email" dir="ltr" type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="login-password" className="text-xs">{t("common.password", "Password")}</Label>
            <Input id="login-password" dir="ltr" type="text" autoComplete="new-password" required maxLength={200} minLength={MIN_PASSWORD_LENGTH} value={password} onChange={(e) => setPassword(e.target.value)} />
            <div className="flex items-center justify-between gap-2">
              <p className={issue && password ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                {issue ? t(issue.key, issue.fallback) : t("superAdmin.users.passwordHint")}
              </p>
              <Button type="button" size="sm" variant="ghost" onClick={() => setPassword(generateSecurePassword())}>{t("superAdmin.users.generatePassword", "Generate")}</Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">{t("superAdmin.users.roleLabel", "Role")}</Label>
              <Select dir={i18n.dir()} value={role} onValueChange={(v) => setRole(v as StaffRole)}>
                <SelectTrigger aria-label={t("superAdmin.users.roleLabel", "Role")}><SelectValue /></SelectTrigger>
                <SelectContent>{STAFF_ROLES.map((r) => <SelectItem key={r} value={r}>{t(`superAdmin.users.role.${r}`, r)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("superAdmin.users.accountingLabel", "Accounting access")}</Label>
              <Select dir={i18n.dir()} value={role === "tenant_admin" ? "manage" : accountingAccess} disabled={role === "tenant_admin"} onValueChange={(v) => setAccountingAccess(v as AccountingAccess)}>
                <SelectTrigger aria-label={t("superAdmin.users.accountingLabel", "Accounting access")}><SelectValue /></SelectTrigger>
                <SelectContent>{ACCOUNTING_ACCESS.map((a) => <SelectItem key={a} value={a}>{t(`superAdmin.users.accounting.${a}`, a)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>{t("common.cancel", "Cancel")}</Button>
            <Button type="submit" disabled={save.isPending || blocked || !!issue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}>{t("common.save", "Save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SetPasswordDialog({ tenantId, userId }: { tenantId: string; userId: string }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pwd, setPwd] = useState("");
  const [show, setShow] = useState(false);
  const issue = passwordIssue(pwd);

  const save = useMutation({
    mutationFn: async () =>
      await callAdmin({
        action: "set_password",
        tenant_id: tenantId,
        user_id: userId,
        password: pwd,
      }),
    onSuccess: (res) => {
      if (res?.code === "weak_password") {
        toast.error(adminErrorText(res.error));
        return;
      }
      toast.success(t("superAdmin.users.passwordSet", "Password updated"));
      setOpen(false);
      setPwd("");
    },
    onError: (e: unknown) => toast.error(t(`superAdmin.users.errors.${getErrorMessage(e)}`, getErrorMessage(e))),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <KeyRound className="h-3 w-3 me-1" />
          {t("superAdmin.users.setPassword", "Set password")}
        </Button>
      </DialogTrigger>
      <DialogContent dir={i18n.dir()} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("superAdmin.users.setPassword", "Set password")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1">
          <Label className="text-xs">{t("superAdmin.users.newPassword", "New password")}</Label>
          <div className="relative">
            <Input
              type={show ? "text" : "password"}
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
              minLength={MIN_PASSWORD_LENGTH}
            />
            <Button
              type="button" variant="ghost" size="icon"
              aria-label={t(show ? "staffPage.hidePassword" : "staffPage.showPassword")}
              onClick={() => setShow((s) => !s)}
              className="absolute end-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground"
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
          <p className={issue ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {issue
              ? t(issue.key, issue.fallback)
              : t(
                  "superAdmin.users.passwordHint",
                  "At least 12 characters with uppercase, lowercase, a number, and a symbol.",
                )}
          </p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="w-fit px-0"
            onClick={() => setPwd(generateSecurePassword())}
          >
            {t("superAdmin.users.generatePassword", "Generate")}
          </Button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("common.cancel", "Cancel")}
          </Button>
          <Button onClick={() => save.mutate()} disabled={!!issue || save.isPending}>
            {t("common.save", "Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RemoveButton({ onConfirm, name }: { onConfirm: () => Promise<unknown>; name: string }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const confirm = async () => {
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // The caller displays a localized error; retain the dialog for retry.
    } finally {
      setPending(false);
    }
  };
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!pending) setOpen(next); }}>
      <Button size="sm" variant="ghost" className="text-destructive" aria-label={t("superAdmin.users.removeTitle")} onClick={() => setOpen(true)}>
        <Trash2 className="h-3 w-3" />
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("superAdmin.users.removeTitle", "Permanently delete staff account?")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              "superAdmin.users.removeDesc",
              "{{name}}’s login will be permanently deleted. Their email can be used again. Sales, shifts and payroll history remain. Close their open shift first. Shared or customer accounts cannot be deleted here.",
              { name },
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={(event) => { event.preventDefault(); void confirm(); }}>{t("common.delete", "Delete")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
