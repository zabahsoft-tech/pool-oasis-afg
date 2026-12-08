import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("overview"), tenant_id: z.string().uuid().optional() }),
  z.object({
    action: z.literal("purchase"),
    plan_id: z.string().uuid(),
    period: z.enum(["monthly", "annual"]),
  }),
  z.object({
    action: z.literal("admin_set_plan"),
    tenant_id: z.string().uuid(),
    plan_id: z.string().uuid(),
    paid_until: z.string().datetime().nullable().optional(),
  }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });

const errorCode = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const known = [
    "insufficient_wallet_balance",
    "plan_expired_read_only",
    "staff_cap_reached",
    "customer_cap_reached",
    "invalid_billing_period",
    "plan_not_available",
    "invalid_plan_pricing",
    "tenant_not_found",
  ];
  return known.find((code) => message.includes(code)) ?? message;
};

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

    const { data: claims, error: claimsError } = await userClient.auth.getClaims(
      authHeader.replace("Bearer ", ""),
    );
    if (claimsError || !claims?.claims?.sub) return json({ error: "unauthorized" }, 401);
    const callerId = claims.claims.sub as string;

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: "invalid_request" }, 400);
    const body = parsed.data;

    const [{ data: isSuper }, { data: profile }] = await Promise.all([
      admin.rpc("has_role", { _user_id: callerId, _role: "super_admin" }),
      admin.from("profiles").select("active").eq("id", callerId).maybeSingle(),
    ]);
    if (profile?.active !== true) return json({ error: "account_inactive" }, 403);

    const { data: memberships, error: membershipError } = await admin
      .from("user_roles")
      .select("tenant_id, role")
      .eq("user_id", callerId)
      .not("tenant_id", "is", null);
    if (membershipError) throw membershipError;

    let impersonatedTenant: string | null = null;
    if (isSuper) {
      const { data: impersonation } = await admin
        .from("super_admin_impersonations")
        .select("tenant_id")
        .eq("user_id", callerId)
        .maybeSingle();
      impersonatedTenant = impersonation?.tenant_id ?? null;
    }

    if (body.action === "admin_set_plan") {
      if (!isSuper) return json({ error: "forbidden" }, 403);
      const { data, error } = await admin.rpc("admin_set_tenant_plan", {
        _tenant_id: body.tenant_id,
        _plan_id: body.plan_id,
        _paid_until: body.paid_until ?? null,
      });
      if (error) return json({ error: errorCode(error.message) }, 400);
      return json(data);
    }

    let tenantId = impersonatedTenant ?? memberships?.[0]?.tenant_id ?? null;
    if (body.action === "overview" && body.tenant_id) {
      if (!isSuper && !memberships?.some((row) => row.tenant_id === body.tenant_id)) {
        return json({ error: "forbidden" }, 403);
      }
      tenantId = body.tenant_id;
    }
    if (!tenantId) return json({ error: "no_tenant" }, 400);

    if (body.action === "overview") {
      const staffMembership = memberships?.some((row) =>
        row.tenant_id === tenantId && ["tenant_admin", "receptionist", "shopkeeper", "attendance_officer"].includes(row.role)
      );
      if (!isSuper && !staffMembership) return json({ error: "forbidden" }, 403);
      const { data, error } = await admin.rpc("tenant_billing_overview_for", {
        _tenant_id: tenantId,
      });
      if (error) return json({ error: errorCode(error.message) }, 400);
      return json(data);
    }

    const ownerMembership = memberships?.find(
      (row) => row.tenant_id === tenantId && row.role === "tenant_admin",
    );
    if (!ownerMembership) return json({ error: "forbidden" }, 403);

    const { data, error } = await admin.rpc("_purchase_plan_for", {
      _tenant_id: tenantId,
      _user_id: callerId,
      _plan_id: body.plan_id,
      _period: body.period,
    });
    if (error) return json({ error: errorCode(error.message) }, 400);
    return json(data);
  } catch (error) {
    return json({ error: errorCode(error) }, 400);
  }
});
