import { z } from "npm:zod@3";
export const chatInput = z
  .object({
    lang: z.enum(["en", "fa-AF", "ps"]),
    messages: z
      .array(
        z
          .object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(12000) })
          .strict(),
      )
      .min(1)
      .max(12),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      v.messages.at(-1)?.role !== "user" ||
      v.messages.some((m, i) => m.role !== (i % 2 === 0 ? "user" : "assistant")) ||
      v.messages.filter((m) => m.role === "user").some((m) => m.content.length > 1000)
    )
      ctx.addIssue({ code: "custom", message: "invalid_conversation" });
  });

export const savedChatInput = z
  .object({
    lang: z.enum(["en", "fa-AF", "ps"]),
    id: z.string().uuid(),
    requestId: z.string().uuid(),
    question: z.string().trim().min(1).max(1000),
    visitorToken: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    retry: z.number().int().positive().optional(),
  })
  .strict();
