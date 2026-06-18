import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: userRes } = await supabase.auth.getUser(jwt);
    const user = userRes?.user;
    if (!user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: isSuper } = await supabase.rpc("has_role", {
      _user_id: user.id, _role: "super_admin",
    });
    if (!isSuper) {
      return new Response(JSON.stringify({ error: "forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const text = body.body ? String(body.body) : null;
    const audience = String(body.audience ?? "all_tenants");
    const audienceFilter = body.audience_filter ?? {};
    const channels: string[] = Array.isArray(body.channels) ? body.channels : ["in_app", "telegram"];
    const pin = Boolean(body.pin_as_announcement);
    const link = body.link ? String(body.link) : null;

    if (!title || title.length > 200) {
      return new Response(JSON.stringify({ error: "invalid_title" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve tenants
    let q = supabase.from("tenants").select("id,status,plan_tier");
    if (audience === "active_only") q = q.eq("status", "active");
    if (audience === "specific_plan" && audienceFilter?.plan_tier) {
      q = q.eq("plan_tier", String(audienceFilter.plan_tier));
    }
    const { data: tenants, error: tErr } = await q;
    if (tErr) throw tErr;

    const tenantIds = (tenants ?? []).map((t: any) => t.id);
    const stats: Record<string, number> = { tenants: tenantIds.length, notifications: 0, announcements: 0 };

    const finalTitle = title.startsWith("📣") ? title : `📣 ${title}`;

    if (channels.includes("in_app") || channels.includes("telegram")) {
      // Insert one system_notification per tenant; existing trigger dispatches Telegram.
      const rows = tenantIds.map((tid) => ({
        tenant_id: tid,
        audience: "tenant_admin",
        kind: "announcement",
        title: finalTitle,
        body: text,
        link,
      }));
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500);
        const { error } = await supabase.from("system_notifications").insert(chunk);
        if (!error) stats.notifications += chunk.length;
      }
    }

    if (pin) {
      const annRows = tenantIds.map((tid) => ({
        tenant_id: tid,
        author_id: user.id,
        title,
        body: text,
        audience: "all",
        pinned: true,
      }));
      for (let i = 0; i < annRows.length; i += 500) {
        const chunk = annRows.slice(i, i + 500);
        const { error } = await supabase.from("announcements").insert(chunk);
        if (!error) stats.announcements += chunk.length;
      }
    }

    const { data: saved, error: sErr } = await supabase.from("super_broadcasts").insert({
      title,
      body: text,
      audience,
      audience_filter: audienceFilter,
      channels,
      pin_as_announcement: pin,
      sent_by: user.id,
      stats,
    }).select().single();
    if (sErr) throw sErr;

    return new Response(JSON.stringify({ ok: true, broadcast: saved, stats }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: String((e as Error)?.message ?? e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
