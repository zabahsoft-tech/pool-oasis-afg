import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";

const STAFF_ROLES = ["tenant_admin", "receptionist", "shopkeeper"] as const;
const MIN_PASSWORD_LENGTH = 12;

const weakPasswordMessage =
  "Use a stronger password with at least 12 characters, uppercase and lowercase letters, a number, and a symbol. Avoid common words or leaked passwords.";

const isExpectedWeakPasswordError = (message?: string) =>
  !!message && /weak|easy to guess|password/i.test(message);

const validatePassword = (password: string) => {
  if (password.length < MIN_PASSWORD_LENGTH) return weakPasswordMessage;
  if (
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    return weakPasswordMessage;
  }
  const normalized = password.toLowerCase();
  if (
    ["password", "admin", "qwerty", "welcome", "letmein"].some((word) =>
      normalized.includes(word),
    ) ||
    /(?:123456|654321|111111|000000)/.test(normalized) ||
    /(.)\1{3,}/.test(normalized)
  ) {
    return weakPasswordMessage;
  }
  return null;
};

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), tenant_id: z.string().uuid() }),
  z.object({
    action: z.literal("create"),
    tenant_id: z.string().uuid(),
    email: z.string().email().max(255),
    password: z.string().min(1).max(200),
    full_name: z.string().trim().max(120).optional().default(""),
    phone: z.string().trim().max(30).optional().default(""),
    role: z.enum(STAFF_ROLES),
  }),
  z.object({
    action: z.literal("set_role"),
    tenant_id: z.string().uuid(),
    user_id: z.string().uuid(),
    role: z.enum(STAFF_ROLES),
  }),
  z.object({
    action: z.literal("set_active"),
    tenant_id: z.string().uuid(),
    user_id: z.string().uuid(),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("remove"),
    tenant_id: z.string().uuid(),
    user_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("reset_password_email"),
    tenant_id: z.string().uuid(),
    user_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("set_password"),
    tenant_id: z.string().uuid(),
    user_id: z.string().uuid(),
    password: z.string().min(1).max(200),
  }),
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

    const { data: isSuper } = await admin.rpc("has_role", {
      _user_id: callerId,
      _role: "super_admin",
    });
    if (!isSuper) return json({ error: "forbidden" }, 403);

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
    const body = parsed.data;

    // Helper: verify target user is staff in tenant (skip for create/list).
    const ensureMember = async (tenant_id: string, user_id: string) => {
      const { data, error } = await admin
        .from("user_roles")
        .select("id, role")
        .eq("tenant_id", tenant_id)
        .eq("user_id", user_id)
        .in("role", STAFF_ROLES);
      if (error) throw error;
      if (!data || data.length === 0) throw new Error("staff_not_in_tenant");
      return data;
    };

    if (body.action === "list") {
      const { data: roles, error } = await admin
        .from("user_roles")
        .select("user_id, role, created_at")
        .eq("tenant_id", body.tenant_id)
        .in("role", STAFF_ROLES);
      if (error) throw error;

      const userIds = [...new Set((roles ?? []).map((r) => r.user_id))];
      const { data: profiles } = userIds.length
        ? await admin.from("profiles").select("id, full_name, phone, active").in("id", userIds)
        : { data: [] as any[] };
      const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));

      const emails = new Map<string, string>();
      await Promise.all(
        userIds.map(async (id) => {
          const { data } = await admin.auth.admin.getUserById(id);
          if (data?.user?.email) emails.set(id, data.user.email);
        }),
      );

      const rows = (roles ?? []).map((r: any) => {
        const p: any = profileMap.get(r.user_id) ?? {};
        return {
          user_id: r.user_id,
          email: emails.get(r.user_id) ?? null,
          full_name: p.full_name ?? "",
          phone: p.phone ?? "",
          active: p.active ?? true,
          role: r.role,
          created_at: r.created_at,
        };
      });
      return json({ users: rows });
    }

    if (body.action === "create") {
      const passwordError = validatePassword(body.password);
      if (passwordError) return json({ error: passwordError, code: "weak_password" }, 200);

      const { data: created, error: cErr } = await admin.auth.admin.createUser({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: { full_name: body.full_name, phone: body.phone },
      });
      if (cErr || !created.user) {
        const message = isExpectedWeakPasswordError(cErr?.message)
          ? weakPasswordMessage
          : (cErr?.message ?? "create_failed");
        return json(
          {
            error: message,
            code: isExpectedWeakPasswordError(cErr?.message) ? "weak_password" : "create_failed",
          },
          isExpectedWeakPasswordError(cErr?.message) ? 200 : 400,
        );
      }

      const userId = created.user.id;
      // profile auto-created by handle_new_user trigger; patch full_name/phone if provided.
      if (body.full_name || body.phone) {
        await admin
          .from("profiles")
          .update({ full_name: body.full_name || null, phone: body.phone || null })
          .eq("id", userId);
      }
      const { error: rErr } = await admin
        .from("user_roles")
        .insert({ user_id: userId, tenant_id: body.tenant_id, role: body.role });
      if (rErr) {
        // Roll back the created auth user if role assignment fails (e.g. staff cap).
        await admin.auth.admin.deleteUser(userId);
        return json({ error: rErr.message }, 400);
      }
      return json({ user_id: userId });
    }

    if (body.action === "set_role") {
      await ensureMember(body.tenant_id, body.user_id);
      const { error: dErr } = await admin
        .from("user_roles")
        .delete()
        .eq("tenant_id", body.tenant_id)
        .eq("user_id", body.user_id)
        .in("role", STAFF_ROLES);
      if (dErr) return json({ error: dErr.message }, 400);
      const { error: iErr } = await admin
        .from("user_roles")
        .insert({ tenant_id: body.tenant_id, user_id: body.user_id, role: body.role });
      if (iErr) return json({ error: iErr.message }, 400);
      return json({ ok: true });
    }

    if (body.action === "set_active") {
      await ensureMember(body.tenant_id, body.user_id);
      const { error } = await admin
        .from("profiles")
        .update({ active: body.active })
        .eq("id", body.user_id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (body.action === "remove") {
      await ensureMember(body.tenant_id, body.user_id);
      const { error } = await admin
        .from("user_roles")
        .delete()
        .eq("tenant_id", body.tenant_id)
        .eq("user_id", body.user_id)
        .in("role", STAFF_ROLES);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (body.action === "reset_password_email") {
      await ensureMember(body.tenant_id, body.user_id);
      const { data: u } = await admin.auth.admin.getUserById(body.user_id);
      const email = u?.user?.email;
      if (!email) return json({ error: "no_email" }, 400);
      const origin =
        Deno.env.get("SITE_URL") || req.headers.get("origin") || req.headers.get("referer") || "";
      const redirectTo = origin ? `${origin.replace(/\/$/, "")}/reset-password` : undefined;
      const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, email });
    }

    if (body.action === "set_password") {
      await ensureMember(body.tenant_id, body.user_id);
      const passwordError = validatePassword(body.password);
      if (passwordError) return json({ error: passwordError, code: "weak_password" }, 200);

      const { error } = await admin.auth.admin.updateUserById(body.user_id, {
        password: body.password,
      });
      if (error) {
        const message = isExpectedWeakPasswordError(error.message)
          ? weakPasswordMessage
          : error.message;
        return json(
          {
            error: message,
            code: isExpectedWeakPasswordError(error.message)
              ? "weak_password"
              : "set_password_failed",
          },
          isExpectedWeakPasswordError(error.message) ? 200 : 400,
        );
      }
      return json({ ok: true });
    }

    return json({ error: "unknown_action" }, 400);
  } catch (e: any) {
    return json({ error: e?.message ?? "server_error" }, 400);
  }
});
