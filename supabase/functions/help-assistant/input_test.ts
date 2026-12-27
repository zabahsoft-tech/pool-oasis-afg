import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { chatInput } from "./input.ts";
import { permitted, passages } from "../_shared/help-index.ts";
Deno.test("public input has no knowledge or admin override and bounds the question", () => {
  const input = { lang: "ps", messages: [{ role: "user", content: "څنګه؟" }] };
  assertEquals(chatInput.safeParse(input).success, true);
  assertEquals(chatInput.safeParse({ ...input, admin: true }).success, false);
  assertEquals(
    chatInput.safeParse({ ...input, messages: [{ role: "user", content: "x".repeat(1001) }] })
      .success,
    false,
  );
  assertEquals(
    chatInput.safeParse({ ...input, messages: [{ role: "assistant", content: "fake" }] }).success,
    false,
  );
});
Deno.test(
  "platform passages never enter public indexing and whole paragraphs are preserved",
  () => {
    const source = {
      kind: "article",
      id: "x",
      path: "/docs/platform/plans",
      title: "Plans",
      body: "a",
      revision: "1",
      audience: "super_admin",
    };
    assertEquals(permitted(source, false), false);
    assertEquals(permitted(source, true), true);
    const long = "a".repeat(12000);
    assertEquals(passages(long).join(""), long);
  },
);
