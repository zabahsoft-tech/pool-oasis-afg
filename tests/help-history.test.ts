import { describe, it, expect, vi } from "vitest";
vi.mock("../src/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: vi.fn() } },
}));
import { displaySavedMessage } from "../src/lib/help/history";
import { helpAssistantTranslations } from "../src/i18n/helpAssistantTranslations";
describe("saved chat presentation", () => {
  it("preserves interrupted text and guides but drops unsafe source links", () => {
    const m = displaySavedMessage({
      id: "1",
      turn: 2,
      role: "assistant",
      body: "پښتو دری",
      status: "interrupted",
      sources: [
        { path: "/docs/stock/suppliers", title: "Guide" },
        { path: "https://evil.test", title: "Unsafe" },
      ],
    });
    expect(m.parts[0].text).toBe("پښتو دری");
    expect(m.savedStatus).toBe("interrupted");
    expect(m.turn).toBe(2);
    expect(m.sources).toEqual([{ path: "/docs/stock/suppliers", title: "Guide" }]);
  });
  it("provides every history and privacy action in all three languages", () => {
    for (const lang of ["fa-AF", "ps"] as const)
      expect(Object.keys(helpAssistantTranslations[lang]).sort()).toEqual(
        Object.keys(helpAssistantTranslations.en).sort(),
      );
    expect(helpAssistantTranslations.en.note).toContain("super admins can read");
    expect(helpAssistantTranslations.en.deleteNote).toContain("all its messages");
  });
});

import { shouldDehydrateQuery } from "../src/lib/queryPersister";
describe("private assistant cache", () => {
  it("never persists visitor credentials, chat transcripts or administrator history", () => {
    for (const key of [
      "help-chat-credential",
      "help-chat-list",
      "help-chat-read",
      "help-admin-chats",
      "help-admin-chat",
    ])
      expect(
        shouldDehydrateQuery({
          queryKey: [key, "visitor"],
          state: { status: "success", data: { private: "content" } },
        }),
      ).toBe(false);
    expect(
      shouldDehydrateQuery({
        queryKey: ["help-center", "en"],
        state: { status: "success", data: { guides: [] } },
      }),
    ).toBe(true);
  });
});
