import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { collectMediaRefs, mediaUrl, validMediaPath } from "./media.ts";

const tenant = "1c965d91-5abf-49dc-b4ad-299041f47592";

Deno.test("only plain tenant-folder photo paths are accepted", () => {
  assert(validMediaPath(`${tenant}/1700000000000-ab12.jpg`));
  assert(!validMediaPath(`${tenant}/../other/secret.jpg`));
  assert(!validMediaPath(`not-a-tenant/photo.jpg`));
  assert(!validMediaPath(`${tenant}/a b.jpg`));
});

Deno.test("only photos still used by published content are found", () => {
  const refs = collectMediaRefs([{ blocks: [{ image: `media:${tenant}/a.jpg`, items: [{ src: `media:${tenant}/b.png` }] }] }, "https://example.com/x.jpg", null]);
  assertEquals([...refs].sort(), [`${tenant}/a.jpg`, `${tenant}/b.png`]);
  assert(!refs.has(`${tenant}/removed.jpg`));
});

Deno.test("photo links point at the checked endpoint, not at storage", () => {
  const url = mediaUrl("https://x.supabase.co", "my pool", `${tenant}/a.jpg`);
  assert(url.startsWith("https://x.supabase.co/functions/v1/public-site?u=my%20pool&m="));
  assert(!url.includes("token="));
});
