import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { phoneSchema } from "../_shared/phone.ts";
import { permanentlyDeleteStaff, staffDeletionScopeError } from "./removal.ts";
import {
  ACCOUNTING_ACCESS,
  LOGIN_ROLES,
  NO_LOGIN_ROLE,
  STAFF_ROLES,
  noLoginActionError,
  accountingAccessChangeError,
  staffAccountChangeError,
  type StaffRole,
} from "./guards.ts";

const MIN_PASSWORD_LENGTH = 8;
const weakPasswordMessage = "Use a password with at least 8 characters.";

const isExpectedWeakPasswordError = (message?: string) =>
  !!message && /weak|easy to guess|password/i.test(message);

const validatePassword = (password: string) =>
  password.length < MIN_PASSWORD_LENGTH ? weakPasswordMessage : null;

const tenantFields = { tenant_id: z.string().uuid(), user_id: z.string().uuid() };
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), tenant_id: z.string().uuid() }),
  z.object({
    action: z.literal("create"),
    tenant_id: z.string().uuid(),
    email: z.string().email().max(255),
    password: z.string().min(1).max(200),
    full_name: z.string().trim().max(120).optional().default(""),
    phone: phoneSchema.optional().default(""),
    role: z.enum(LOGIN_ROLES),
    accounting_access: z.enum(ACCOUNTING_ACCESS).optional().default("none"),
  }),
  z.object({
    action: z.literal("create_employee"),
    tenant_id: z.string().uuid(),
    full_name: z.string().trim().min(1).max(120),
    phone: phoneSchema.optional().default(""),
  }),
  z.object({
    action: z.literal("grant_login"),
    ...tenantFields,
    email: z.string().email().max(255),
    password: z.string().min(1).max(200),
    role: z.enum(LOGIN_ROLES),
    accounting_access: z.enum(ACCOUNTING_ACCESS).optional().default("none"),
  }),
  z.object({ action: z.literal("set_role"), ...tenantFields, role: z.enum(LOGIN_ROLES) }),
  z.object({ action: z.literal("set_active"), ...tenantFields, active: z.boolean() }),
  z.object({
    action: z.literal("set_accounting"),
    ...tenantFields,
    accounting_access: z.enum(ACCOUNTING_ACCESS),
  }),
  z.object({ action: z.literal("remove"), ...tenantFields }),
  z.object({ action: z.literal("reset_password_email"), ...tenantFields }),
  z.object({ action: z.literal("set_password"), ...tenantFields, password: z.string().min(1).max(200) }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: claims, error: claimsErr } = await userClient.auth.getClaims(
      authHeader.replace("Bearer ", ""),
    );
    if (claimsErr || !claims?.claims?.sub) return json({ error: "unauthorized" }, 401);
    const callerId = claims.claims.sub as string;

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: parsed.error.issues.some(issue => issue.message === "invalid_phone") ? "invalid_phone" : parsed.error.flatten() }, 400);
    const body = parsed.data;

    const { data: isSuper } = await admin.rpc("has_role", {
      _user_id: callerId,
      _role: "super_admin",
    });
    if (!isSuper) {
      const [{ data: ownerRole }, { data: callerProfile }] = await Promise.all([
        admin.from("user_roles").select("id")
          .eq("user_id", callerId).eq("tenant_id", body.tenant_id).eq("role", "tenant_admin").maybeSingle(),
        admin.from("profiles").select("active").eq("id", callerId).maybeSingle(),
      ]);
      if (!ownerRole || callerProfile?.active !== true) return json({ error: "forbidden" }, 403);
    }

    const ensureMember = async (tenant_id: string, user_id: string) => {
      const { data, error } = await admin.from("user_roles")
        .select("id, role, accounting_access")
        .eq("tenant_id", tenant_id).eq("user_id", user_id).in("role", STAFF_ROLES);
      if (error) throw error;
      if (!data || data.length === 0) throw new Error("staff_not_in_tenant");
      if (!isSuper) {
        const { data: allRoles, error: scopeError } = await admin.from("user_roles")
          .select("role, tenant_id").eq("user_id", user_id);
        if (scopeError) throw scopeError;
        if (allRoles?.some((row) => row.role === "super_admin" || (row.tenant_id && row.tenant_id !== tenant_id))) {
          throw new Error("protected_account");
        }
      }
      return data as { id: string; role: StaffRole; accounting_access: string }[];
    };

    const getTargetState = async (tenant_id: string, user_id: string) => {
      const roles = await ensureMember(tenant_id, user_id);
      const [{ data: profile }, { data: adminRoles }] = await Promise.all([
        admin.from("profiles").select("active").eq("id", user_id).maybeSingle(),
        admin.from("user_roles").select("user_id").eq("tenant_id", tenant_id).eq("role", "tenant_admin"),
      ]);
      const adminIds = (adminRoles ?? []).map((row) => row.user_id);
      const { data: activeAdmins } = adminIds.length
        ? await admin.from("profiles").select("id").in("id", adminIds).eq("active", true)
        : { data: [] as { id: string }[] };
      return {
        roles,
        active: profile?.active !== false,
        activeAdminCount: (activeAdmins ?? []).length,
      };
    };

    if (body.action === "list") {
      const { data: roles, error } = await admin.from("user_roles")
        .select("user_id, role, accounting_access, created_at")
        .eq("tenant_id", body.tenant_id).in("role", STAFF_ROLES);
      if (error) throw error;
      const userIds = [...new Set((roles ?? []).map((r) => r.user_id))];
      const { data: profiles } = userIds.length
        ? await admin.from("profiles").select("id, full_name, phone, avatar_url, active").in("id", userIds)
        : { data: [] as any[] };
      const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));
      const emails = new Map<string, string>();
      await Promise.all(userIds.map(async (id) => {
        const { data } = await admin.auth.admin.getUserById(id);
        if (data?.user?.email) emails.set(id, data.user.email);
      }));
      return json({
        users: (roles ?? []).map((r: any) => {
          const p: any = profileMap.get(r.user_id) ?? {};
          return {
            user_id: r.user_id,
            email: r.role === NO_LOGIN_ROLE ? null : emails.get(r.user_id) ?? null,
            has_login: r.role !== NO_LOGIN_ROLE,
            full_name: p.full_name ?? "",
            phone: p.phone ?? "",
            avatar_url: p.avatar_url ?? null,
            active: p.active ?? true,
            role: r.role,
            accounting_access: r.role === "tenant_admin" ? "manage" : r.accounting_access,
            created_at: r.created_at,
          };
        }),
      });
    }

    if (body.action === "create") {
      const passwordError = validatePassword(body.password);
      if (passwordError) return json({ error: passwordError, code: "weak_password" }, 200);
      const { data: billing, error: billingError } = await admin.rpc("tenant_billing_overview_for", {
        _tenant_id: body.tenant_id,
      });
      if (billingError) return json({ error: billingError.message }, 400);
      if (billing?.read_only) return json({ error: "plan_expired_read_only", code: "plan_expired_read_only" }, 400);
      if (billing && billing.staff_cap !== null && billing.staff_used >= billing.staff_cap) {
        return json({ error: "staff_cap_reached", code: "staff_cap_reached", usage: {
          used: billing.staff_used, cap: billing.staff_cap, plan: billing.effective_plan_code,
        } }, 400);
      }
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: { full_name: body.full_name, phone: body.phone },
      });
      if (createError || !created.user) {
        const weak = isExpectedWeakPasswordError(createError?.message);
        return json({
          error: weak ? weakPasswordMessage : (createError?.message ?? "create_failed"),
          code: weak ? "weak_password" : "create_failed",
        }, weak ? 200 : 400);
      }
      const userId = created.user.id;
      const { error: profileError } = await admin.from("profiles").update({
        full_name: body.full_name || null,
        phone: body.phone || null,
        tenant_id: body.tenant_id,
        active: true,
      }).eq("id", userId);
      if (profileError) {
        await admin.auth.admin.deleteUser(userId);
        return json({ error: profileError.message }, 400);
      }
      const { error: roleError } = await admin.from("user_roles").insert({
        user_id: userId,
        tenant_id: body.tenant_id,
        role: body.role,
        accounting_access: body.role === "tenant_admin" ? "manage" : body.accounting_access,
      });
      if (roleError) {
        await admin.auth.admin.deleteUser(userId);
        const code = roleError.message.includes("staff_cap_reached")
          ? "staff_cap_reached"
          : roleError.message.includes("plan_expired_read_only")
            ? "plan_expired_read_only"
            : roleError.message;
        return json({ error: code, code }, 400);
      }
      return json({ user_id: userId });
    }

    if (body.action === "create_employee") {
      const { data: billing, error: billingError } = await admin.rpc("tenant_billing_overview_for", {
        _tenant_id: body.tenant_id,
      });
      if (billingError) return json({ error: billingError.message }, 400);
      if (billing?.read_only) return json({ error: "plan_expired_read_only", code: "plan_expired_read_only" }, 400);
      // Auth needs an address; this one is unusable and the account is banned, so nobody can sign in with it.
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: `staff-${crypto.randomUUID()}@no-login.invalid`,
        password: `${crypto.randomUUID()}${crypto.randomUUID()}`,
        email_confirm: true,
        user_metadata: { full_name: body.full_name, phone: body.phone },
      });
      if (createError || !created.user) return json({ error: "create_failed", code: "create_failed" }, 400);
      const userId = created.user.id;
      const fail = async (message: string) => {
        await admin.auth.admin.deleteUser(userId);
        return json({ error: message.includes("plan_expired_read_only") ? "plan_expired_read_only" : "create_failed" }, 400);
      };
      const { error: banError } = await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
      if (banError) return await fail(banError.message);
      const { error: profileError } = await admin.from("profiles").update({
        full_name: body.full_name, phone: body.phone || null, tenant_id: body.tenant_id, active: true,
      }).eq("id", userId);
      if (profileError) return await fail(profileError.message);
      const { error: roleError } = await admin.from("user_roles").insert({
        user_id: userId, tenant_id: body.tenant_id, role: NO_LOGIN_ROLE, accounting_access: "none",
      });
      if (roleError) return await fail(roleError.message);
      return json({ user_id: userId });
    }

    if (body.action === "grant_login") {
      const passwordError = validatePassword(body.password);
      if (passwordError) return json({ error: passwordError, code: "weak_password" }, 200);
      const roles = await ensureMember(body.tenant_id, body.user_id);
      const guard = noLoginActionError(roles.map((r) => r.role), "grant_login");
      if (guard) return json({ error: guard }, 400);
      const { data: billing, error: billingError } = await admin.rpc("tenant_billing_overview_for", {
        _tenant_id: body.tenant_id,
      });
      if (billingError) return json({ error: billingError.message }, 400);
      if (billing?.read_only) return json({ error: "plan_expired_read_only", code: "plan_expired_read_only" }, 400);
      if (billing && billing.staff_cap !== null && billing.staff_used >= billing.staff_cap) {
        return json({ error: "staff_cap_reached", code: "staff_cap_reached" }, 400);
      }
      const { data: before } = await admin.auth.admin.getUserById(body.user_id);
      const previousEmail = before?.user?.email;
      if (!previousEmail) return json({ error: "staff_not_in_tenant" }, 400);
      const { data: profile } = await admin.from("profiles").select("active").eq("id", body.user_id).maybeSingle();
      const { error: authError } = await admin.auth.admin.updateUserById(body.user_id, {
        email: body.email, password: body.password, email_confirm: true,
        ban_duration: profile?.active === false ? "876000h" : "none",
      });
      if (authError) {
        const weak = isExpectedWeakPasswordError(authError.message);
        if (weak) return json({ error: weakPasswordMessage, code: "weak_password" }, 200);
        const taken = /already|registered|exists/i.test(authError.message);
        return json({ error: taken ? "email_in_use" : "create_failed" }, 400);
      }
      // The staff-limit trigger re-checks the plan here, so a full plan cannot be exceeded by a race.
      const { error: roleError } = await admin.from("user_roles").update({
        role: body.role, accounting_access: body.role === "tenant_admin" ? "manage" : body.accounting_access,
      }).eq("tenant_id", body.tenant_id).eq("user_id", body.user_id).eq("role", NO_LOGIN_ROLE);
      if (roleError) {
        await admin.auth.admin.updateUserById(body.user_id, {
          email: previousEmail, email_confirm: true, ban_duration: "876000h",
          password: `${crypto.randomUUID()}${crypto.randomUUID()}`,
        });
        const code = ["staff_cap_reached", "plan_expired_read_only"].find((c) => roleError.message.includes(c)) ?? "create_failed";
        return json({ error: code, code }, 400);
      }
      return json({ ok: true });
    }

    if (body.action === "set_role") {
      const target = await getTargetState(body.tenant_id, body.user_id);
      const noLogin = noLoginActionError(target.roles.map((r) => r.role), "set_role");
      if (noLogin) return json({ error: noLogin }, 400);
      const guard = staffAccountChangeError({
        action: "set_role", callerId, targetUserId: body.user_id,
        targetRoles: target.roles.map((r) => r.role), targetActive: target.active,
        activeAdminCount: target.activeAdminCount, nextRole: body.role,
      });
      if (guard) return json({ error: guard }, 400);
      const { error: roleError } = await admin.rpc("set_staff_role_atomic", {
        _tenant_id: body.tenant_id, _user_id: body.user_id, _role: body.role,
      });
      if (roleError) return json({ error: roleError.message }, 400);
      return json({ ok: true });
    }

    if (body.action === "set_accounting") {
      const target = await getTargetState(body.tenant_id, body.user_id);
      const noLogin = noLoginActionError(target.roles.map((r) => r.role), "set_accounting");
      if (noLogin) return json({ error: noLogin }, 400);
      const guard = accountingAccessChangeError(target.roles.map((r) => r.role), body.accounting_access);
      if (guard) return json({ error: guard }, 400);
      const { error } = await admin.from("user_roles").update({ accounting_access: body.accounting_access })
        .eq("tenant_id", body.tenant_id).eq("user_id", body.user_id).in("role", STAFF_ROLES);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (body.action === "set_active") {
      const target = await getTargetState(body.tenant_id, body.user_id);
      const guard = staffAccountChangeError({
        action: "set_active", callerId, targetUserId: body.user_id,
        targetRoles: target.roles.map((r) => r.role), targetActive: target.active,
        activeAdminCount: target.activeAdminCount, nextActive: body.active,
      });
      if (guard) return json({ error: guard }, 400);
      // Staff without a login stay blocked from signing in whether active or not.
      const hasLogin = !target.roles.some((r) => r.role === NO_LOGIN_ROLE);
      if (hasLogin) {
        const { error: authError } = await admin.auth.admin.updateUserById(body.user_id, {
          ban_duration: body.active ? "none" : "876000h",
        });
        if (authError) return json({ error: authError.message }, 400);
      }
      const { error } = await admin.from("profiles").update({ active: body.active }).eq("id", body.user_id);
      if (error) {
        if (hasLogin) await admin.auth.admin.updateUserById(body.user_id, {
          ban_duration: target.active ? "none" : "876000h",
        });
        return json({ error: error.message }, 400);
      }
      return json({ ok: true });
    }

    if (body.action === "remove") {
      const { data: callerProfile, error: callerError } = await admin.from("profiles")
        .select("active").eq("id", callerId).maybeSingle();
      if (callerError || callerProfile?.active !== true) return json({ error: "forbidden" }, 403);
      const target = await getTargetState(body.tenant_id, body.user_id);
      const guard = staffAccountChangeError({
        action: "remove", callerId, targetUserId: body.user_id,
        targetRoles: target.roles.map((r) => r.role), targetActive: target.active,
        activeAdminCount: target.activeAdminCount,
      });
      if (guard) return json({ error: guard }, 400);
      const [allRoles, profile, customers, ownedPools] = await Promise.all([
        admin.from("user_roles").select("role, tenant_id").eq("user_id", body.user_id),
        admin.from("profiles").select("tenant_id").eq("id", body.user_id).maybeSingle(),
        admin.from("customers").select("id").or(`user_id.eq.${body.user_id},auth_user_id.eq.${body.user_id}`).limit(1),
        admin.from("tenants").select("id").eq("created_by", body.user_id).neq("id", body.tenant_id).limit(1),
      ]);
      if ([allRoles, profile, customers, ownedPools].some((result) => result.error)) {
        return json({ error: "staff_delete_failed" }, 400);
      }
      const scopeError = staffDeletionScopeError(
        body.tenant_id, allRoles.data ?? [], profile.data?.tenant_id ?? null,
        !!customers.data?.length, !!ownedPools.data?.length,
      );
      if (scopeError) return json({ error: scopeError }, 400);
      const deletionError = await permanentlyDeleteStaff(body.user_id, (id, soft) => admin.auth.admin.deleteUser(id, soft));
      if (deletionError) return json({ error: deletionError }, 400);
      return json({ ok: true });
    }

    if (body.action === "reset_password_email") {
      const members = await ensureMember(body.tenant_id, body.user_id);
      const noLogin = noLoginActionError(members.map((r) => r.role), "reset_password_email");
      if (noLogin) return json({ error: noLogin }, 400);
      const { data: target } = await admin.auth.admin.getUserById(body.user_id);
      const email = target?.user?.email;
      if (!email) return json({ error: "no_email" }, 400);
      const origin = Deno.env.get("SITE_URL") || req.headers.get("origin") || req.headers.get("referer") || "";
      const redirectTo = origin ? `${origin.replace(/\/$/, "")}/reset-password` : undefined;
      const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, email });
    }

    if (body.action === "set_password") {
      const members = await ensureMember(body.tenant_id, body.user_id);
      const noLogin = noLoginActionError(members.map((r) => r.role), "set_password");
      if (noLogin) return json({ error: noLogin }, 400);
      const passwordError = validatePassword(body.password);
      if (passwordError) return json({ error: passwordError, code: "weak_password" }, 200);
      const { error } = await admin.auth.admin.updateUserById(body.user_id, { password: body.password });
      if (error) {
        const weak = isExpectedWeakPasswordError(error.message);
        return json({
          error: weak ? weakPasswordMessage : error.message,
          code: weak ? "weak_password" : "set_password_failed",
        }, weak ? 200 : 400);
      }
      return json({ ok: true });
    }

    return json({ error: "unknown_action" }, 400);
  } catch (e: any) {
    return json({ error: e?.message ?? "server_error" }, 400);
  }
});
