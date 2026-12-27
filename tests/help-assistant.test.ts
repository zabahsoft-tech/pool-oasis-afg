import { describe, it, expect } from "vitest";
import {
  assistantEvent,
  conversationPayload,
  readAssistantStream,
} from "../src/lib/help/assistant";
describe("help assistant contract", () => {
  it("sends every previous message without silently truncating history", () => {
    const messages = Array.from({ length: 12 }, (_, i) => ({
      role: i % 2 ? ("assistant" as const) : ("user" as const),
      parts: [{ type: "text" as const, text: `turn ${i}` }],
    }));
    expect(conversationPayload(messages).map((m) => m.content)).toEqual(
      messages.map((m) => m.parts[0].text),
    );
    expect(() => conversationPayload([...messages, messages[0]])).toThrow("limit");
  });
  it("accepts only local guide source links", () => {
    expect(
      assistantEvent.safeParse({
        type: "sources",
        sources: [{ path: "/docs/stock/suppliers", title: "Suppliers" }],
      }).success,
    ).toBe(true);
    expect(
      assistantEvent.safeParse({
        type: "sources",
        sources: [{ path: "https://evil.test", title: "Fake" }],
      }).success,
    ).toBe(false);
  });
  it("reads split multilingual stream frames and confirms completion", async () => {
    const bytes = new TextEncoder().encode(
      JSON.stringify({ type: "text", text: "پښتو دری" }) +
        "\n" +
        JSON.stringify({ type: "done" }) +
        "\n",
    );
    const response = new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(bytes.slice(0, 25));
          c.enqueue(bytes.slice(25));
          c.close();
        },
      }),
    );
    const received: unknown[] = [];
    await readAssistantStream(response, (e) => received.push(e));
    expect(received).toEqual([{ type: "text", text: "پښتو دری" }, { type: "done" }]);
  });
  it("does not treat a dropped stream as a finished answer", async () => {
    await expect(
      readAssistantStream(new Response('{"type":"text","text":"partial"}\n'), () => {}),
    ).rejects.toThrow("failed");
  });
  it("preserves terminal credit/filter failures for localized feedback", async () => {
    await expect(
      readAssistantStream(new Response('{"type":"error","error":"credits"}\n'), () => {}),
    ).rejects.toThrow("credits");
  });
});
