import { expect, test } from "bun:test";
import { documentAiRequestHistory, type DocumentAiMessage } from "../src/lib/docs/aiHistory";

test("document refinement continues beyond ten exchanges with the latest twenty messages", () => {
  const history: DocumentAiMessage[] = Array.from({ length: 50 }, (_, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    content: `Message ${i}`,
  }));
  const request = documentAiRequestHistory(history);
  expect(request).toHaveLength(20);
  expect(request[0]).toEqual(history[30]);
  expect(request[19]).toEqual(history[49]);
  expect(history).toHaveLength(50);
});

test("full template replies fit the twelve-thousand-character history limit without altering displayed replies", () => {
  const content = "```html\n" + "h".repeat(60000) + "\n```\n```css\n" + "c".repeat(30000) + "\n```";
  const history: DocumentAiMessage[] = [{ role: "assistant", content }];
  const request = documentAiRequestHistory(history);
  expect(request[0].content).toHaveLength(12000);
  expect(request[0].content).toStartWith("```html\n");
  expect(request[0].content).toEndWith("the current template is provided separately.]");
  expect(history[0].content).toBe(content);
});

test("short history and messages exactly at the content limit remain intact", () => {
  const history: DocumentAiMessage[] = [
    { role: "user", content: "Change the heading" },
    { role: "assistant", content: "x".repeat(12000) },
  ];
  expect(documentAiRequestHistory(history)).toEqual(history);
  expect(documentAiRequestHistory([])).toEqual([]);
});