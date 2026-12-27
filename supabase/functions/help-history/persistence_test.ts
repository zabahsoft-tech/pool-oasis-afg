import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const url = Deno.env.get("SUPABASE_URL"),
  key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const makeClient=()=>createClient(url!,key!);
async function fixture(
  run: (client: ReturnType<typeof makeClient>, id: string) => Promise<void>,
) {
  const client = makeClient();
  const { data, error } = await client
    .from("help_conversations")
    .insert({ visitor_hash: "b".repeat(64), title: "Temporary persistence test" })
    .select("id")
    .single();
  if (error) throw error;
  try {
    await run(client, data.id);
  } finally {
    const result = await client.from("help_conversations").delete().eq("id", data.id);
    if (result.error) throw result.error;
  }
}
const test = (name: string, fn: () => Promise<void>) =>
  Deno.test({ name, ignore: !url || !key, fn });
const begin = (
  client: ReturnType<typeof makeClient>,
  id: string,
  request: string,
  retry: number | null = null,
) =>
  client.rpc("help_chat_begin", {
    _id: id,
    _request: request,
    _question: "How do I record attendance?",
    _lang: "en",
    _retry: retry,
    _privileged: false,
  });
const save = (
  client: ReturnType<typeof makeClient>,
  id: string,
  request: string,
  status: string,
) =>
  client.rpc("help_chat_checkpoint", {
    _id: id,
    _request: request,
    _body: "Saved answer",
    _sources: [],
    _status: status,
    _error: null,
  });
test("atomic turn locks refuse a concurrent different send", () =>
  fixture(async (c, id) => {
    const a = crypto.randomUUID(),
      b = crypto.randomUUID();
    const results = await Promise.all([begin(c, id, a), begin(c, id, b)]);
    assertEquals(results.filter((r) => !r.error).length, 1);
    assert(results.some((r) => r.error?.message.includes("chat_busy")));
    const rows = await c.from("help_chat_messages").select("id").eq("conversation_id", id);
    assertEquals(rows.data?.length, 2);
  }));
test("request receipts deduplicate original requests even after retry", () =>
  fixture(async (c, id) => {
    const request = crypto.randomUUID();
    assertEquals((await begin(c, id, request)).error, null);
    assertEquals((await save(c, id, request, "failed")).data, true);
    const retry = await begin(c, id, crypto.randomUUID(), 1);
    assert(retry.data); assertEquals(retry.data.turn, 1);
    const replay = await begin(c, id, request);
    assert(replay.data); assertEquals(replay.data.duplicate, true);
    const rows = await c.from("help_chat_messages").select("id").eq("conversation_id", id);
    assertEquals(rows.data?.length, 2);
  }));
test("completed answers persist and failed later turns do not erase them", () =>
  fixture(async (c, id) => {
    const a = crypto.randomUUID();
    await begin(c, id, a);
    await save(c, id, a, "complete");
    const b = crypto.randomUUID();
    await begin(c, id, b);
    await save(c, id, b, "failed");
    const rows = await c
      .from("help_chat_messages")
      .select("body,status")
      .eq("conversation_id", id)
      .eq("role", "assistant")
      .order("turn");
    assertEquals(
      rows.data?.map((r) => r.status),
      ["complete", "failed"],
    );
    assertEquals(rows.data?.[0].body, "Saved answer");
  }));
test("deletion prevents in-flight checkpoint from recreating messages", () =>
  fixture(async (c, id) => {
    const a = crypto.randomUUID();
    await begin(c, id, a);
    const deleted = await c.rpc("help_chat_delete", { _id: id, _actor: null });
    assertEquals(deleted.error, null);
    assertEquals((await save(c, id, a, "complete")).data, false);
    const rows = await c.from("help_chat_messages").select("id").eq("conversation_id", id);
    assertEquals(rows.data, []);
  }));
