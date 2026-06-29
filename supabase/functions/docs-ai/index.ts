// Edge function: docs-ai
// Streams template suggestions from Lovable AI Gateway. The client sends:
//   { kind, paper, currentHtml, currentCss, variableReference, message }
// and receives a plain-text stream of HTML+CSS edits or chat replies.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { kind, paper, currentHtml, currentCss, variableReference, message, history } = await req.json();
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "missing LOVABLE_API_KEY" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const system = [
      `You are a template designer for a Branding Document Kit.`,
      `You edit a single HTML+CSS template of kind "${kind}" for paper "${paper}".`,
      `Templates use a minimal Handlebars subset: {{var}}, {{#each items}}, {{#if x}}, {{format date "YYYY-MM-DD"}}, {{money amount}}.`,
      `Only use the variables documented below. Never invent new ones.`,
      ``,
      variableReference,
      ``,
      `When the user asks for a change, reply with two clearly fenced code blocks:`,
      "```html",
      "<full updated HTML>",
      "```",
      "```css",
      "<full updated CSS>",
      "```",
      `Plus a short one-line summary above the blocks. Do not omit unchanged sections.`,
      ``,
      `Current HTML:\n\`\`\`html\n${currentHtml || "(empty)"}\n\`\`\``,
      `Current CSS:\n\`\`\`css\n${currentCss || "(empty)"}\n\`\`\``,
    ].join("\n");

    const messages = [
      { role: "system", content: system },
      ...(Array.isArray(history) ? history : []),
      { role: "user", content: String(message ?? "") },
    ];

    const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages,
        stream: true,
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const text = await upstream.text();
      return new Response(JSON.stringify({ error: text, status: upstream.status }), {
        status: upstream.status === 429 ? 429 : upstream.status === 402 ? 402 : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Convert OpenAI-compatible SSE to plain text chunks.
    const stream = new ReadableStream({
      async start(controller) {
        const reader = upstream.body!.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";
            for (const line of lines) {
              const m = line.trim();
              if (!m.startsWith("data:")) continue;
              const payload = m.slice(5).trim();
              if (payload === "[DONE]") { controller.close(); return; }
              try {
                const json = JSON.parse(payload);
                const delta = json.choices?.[0]?.delta?.content;
                if (delta) controller.enqueue(new TextEncoder().encode(delta));
              } catch { /* ignore malformed */ }
            }
          }
          controller.close();
        } catch (e) {
          controller.error(e);
        }
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
