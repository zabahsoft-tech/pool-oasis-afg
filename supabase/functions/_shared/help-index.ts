import { generateEmbeddings } from "npm:@lovable.dev/ai-gateway@0.4.1";
import type {} from "./ai-gateway/models.d.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
export type Source = {
  kind: string;
  id: string;
  path: string;
  audience: string;
  title: string;
  body: string;
  revision: string;
};
export function passages(body: string): string[] {
  return body
    .split(/\n(?=##?\s)/)
    .flatMap((part) => {
      const chunks: string[] = [];
      // Retain all text, splitting oversized sections at paragraph boundaries.
      let pending = "";
      for (const line of part.split("\n")) {
        if (pending.length + line.length > 5500 && pending) {
          chunks.push(pending);
          pending = "";
        }
        for (let offset = 0; offset < line.length; offset += 5500) {
          const text = line.slice(offset, offset + 5500);
          if (pending.length + text.length > 5500) {
            chunks.push(pending);
            pending = "";
          }
          pending += (pending ? "\n" : "") + text;
        }
      }
      if (pending.trim()) chunks.push(pending.trim());
      return chunks;
    })
    .filter(Boolean);
}
export function permitted(s: Source, admin: boolean) {
  return admin || s.audience === "public";
}
export async function ensureIndex(client: SupabaseClient, lang: string, admin: boolean) {
  const { data: sources, error } = await client.rpc("help_index_sources", { _lang: lang });
  if (error) throw error;
  const { data: saved, error: readError } = await client
    .from("help_chunks")
    .select("source_kind,source_id,revision")
    .eq("lang", lang)
    .range(0, 9999);
  if (readError) throw readError;
  const versions = new Map(
    (saved || []).map((r) => [`${r.source_kind}:${r.source_id}`, r.revision]),
  );
  const needed = ((sources as Source[]) || []).filter(
    (s) => permitted(s, admin) && versions.get(`${s.kind}:${s.id}`) !== s.revision,
  );
  const chunks = needed.flatMap((s) =>
    passages(s.body).map((content, part) => ({ ...s, content, part })),
  );
  for (let i = 0; i < chunks.length; i += 24) {
    const batch = chunks.slice(i, i + 24);
    const output = await generateEmbeddings({
      model: "google/gemini-embedding-2",
      input: batch.map((c) => `${c.title}\n${c.content}`),
    });
    const rows = batch.map((c, j) => {
      const vector = output.data.find((d) => d.index === j)?.embedding;
      if (!Array.isArray(vector) || !vector.length) throw new Error("invalid_embedding");
      return {
        kind: c.kind,
        id: c.id,
        part: c.part,
        content: c.content,
        revision: c.revision,
        embedding: JSON.stringify(vector),
      };
    });
    const { error: writeError } = await client.rpc("help_store_chunks", {
      _lang: lang,
      _rows: rows,
    });
    if (writeError) throw writeError;
  }
  return chunks.length;
}
