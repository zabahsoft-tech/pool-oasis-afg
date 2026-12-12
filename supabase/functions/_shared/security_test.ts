import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { authenticatedCaller, safeNotificationLink, escapeTelegram } from "./security.ts";

Deno.test("notifications reject external and executable links", () => {
  for (const link of ["javascript:alert(1)", "https://evil.example", "//evil.example", "/\\evil.example", "https://pool.zdb.af@evil.example", "https://pool.zdb.af/\nmalicious"]) {
    assertEquals(safeNotificationLink(link, "https://pool.zdb.af"), null);
  }
  assertEquals(safeNotificationLink("/app/payments", "https://pool.zdb.af"), "https://pool.zdb.af/app/payments");
});
Deno.test("Telegram attribute quotes are encoded", () => {
  assertEquals(escapeTelegram('"<&'), "&quot;&lt;&amp;");
});
Deno.test("missing caller authentication fails before any privileged read", async () => {
  assertEquals(await authenticatedCaller(new Request("http://localhost")), null);
});