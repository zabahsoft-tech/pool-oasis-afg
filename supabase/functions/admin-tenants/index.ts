import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";

const confirmation = {
  tenant_id: z.string().uuid(),
  confirmation: z.string().max(200),
  reason: z.string().trim().min(3).max(500),
};
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("preview"), tenant_id: z.string().uuid() }),
  z.object({ action: z.literal("reset"), ...confirmation }),
  z.object({ action: z.literal("delete_pool"), ...confirmation }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });

const errorCode = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  return [
    "not_authorized",
    "tenant_not_found",
    "confirmation_mismatch",
    "reason_required",
  ].find((code) => message.includes(code)) ?? "request_failed";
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
    if (!isSuper || profile?.active !== true) return json({ error: "forbidden" }, 403);

    if (body.action === "preview") {
      const { data, error } = await admin.rpc("super_admin_tenant_preview", {
        _actor_id: callerId,
        _tenant_id: body.tenant_id,
      });
      if (error) return json({ error: errorCode(error) }, 400);
      return json(data);
    }

    const rpc = body.action === "reset" ? "super_admin_reset_tenant" : "super_admin_delete_tenant";
    const { data, error } = await admin.rpc(rpc, {
      _actor_id: callerId,
      _tenant_id: body.tenant_id,
      _confirmation: body.confirmation,
      _reason: body.reason,
    });
    if (error) return json({ error: errorCode(error) }, 400);
    if (body.action === "reset") return json(data);

    const userIds = Array.isArray(data?.user_ids) ? data.user_ids as string[] : [];
    const failed: string[] = [];
    let deleted = 0;
    for (const userId of userIds) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
      if (deleteError) failed.push(userId);
      else deleted += 1;
    }

    const { data: actionRow } = await admin
      .from("super_admin_actions")
      .select("id,details")
      .eq("actor_id", callerId)
      .eq("tenant_id", body.tenant_id)
      .eq("action", "delete_pool")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (actionRow) {
      const previous = typeof actionRow.details === "object" && actionRow.details !== null
        ? actionRow.details as Record<string, unknown>
        : {};
      await admin.from("super_admin_actions").update({
        details: {
          ...previous,
          auth_users_deleted: deleted,
          auth_cleanup_failed: failed,
        },
      }).eq("id", actionRow.id);
    }

    return json({
      ...data,
      auth_users_deleted: deleted,
      auth_cleanup_failed: failed.length,
    });
  } catch (error) {
    return json({ error: errorCode(error) }, 400);
  }
});
