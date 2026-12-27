import { describe, expect, it } from "vitest";
import { desktopSupportContact } from "@/lib/landing/desktopSupport";

describe("desktop sign-in support contacts", () => {
  it("shows no contact when the published website has none", () => {
    expect(desktopSupportContact(null)).toEqual({});
    expect(desktopSupportContact({})).toEqual({});
    expect(desktopSupportContact({ footer: { email: "", phone: "", whatsapp: "" } })).toEqual({});
    expect(desktopSupportContact([{ footer: { email: "a@b.af" } }])).toEqual({});
  });

  it("reads email, phone and WhatsApp only from the published footer", () => {
    const contact = desktopSupportContact({
      email: "top@level.af",
      footer: { email: " info@pool.af ", phone: "070 123 4567", whatsapp: "+93 70 123 4567" },
    });
    expect(contact.email).toBe("info@pool.af");
    expect(contact.emailHref).toBe("mailto:info@pool.af");
    expect(contact.phone).toMatch(/^\+93\d+$/);
    expect(contact.whatsapp).toMatch(/^\+\d+$/);
  });

  it("omits unsafe or invalid values instead of linking to them", () => {
    const contact = desktopSupportContact({
      footer: {
        email: "x@y.af?cc=evil@z.com",
        phone: "javascript:alert(1)",
        whatsapp: "https://evil.example/wa?state=abc",
      },
    });
    expect(contact).toEqual({});
  });
});
