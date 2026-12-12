import { expect, test } from "bun:test";
import { safePrintColor } from "../src/lib/security/printColor";
import { toCsv } from "../src/lib/csv";

test("receipt and customer-report colors cannot terminate a style element", () => {
  expect(safePrintColor("</style><script>alert(1)</script>")).toBe("#0f172a");
  expect(safePrintColor("#0ea5e9")).toBe("#0ea5e9");
  expect(safePrintColor("#abc")).toBe("#abc");
  expect(safePrintColor("#12345")).toBe("#0f172a");
});

test("expense CSV text cannot execute a spreadsheet formula", () => {
  for (const value of ["=1+1", "+SUM(A1)", "-1+1", "@SUM(A1)", "\t=1+1", "  =1+1"]) {
    expect(toCsv([{ value }], [{ key: "value", label: "Value" }]).split("\n")[1]).toStartWith("'");
  }
  expect(toCsv([{ value: -100 }], [{ key: "value", label: "Value" }])).toBe("Value\n-100");
  expect(toCsv([{ value: 'Safe, "text"' }], [{ key: "value", label: "Value" }])).toBe('Value\n"Safe, ""text"""');
});

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("The configured app connection is required");
const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

for (const name of ["docs-ai", "notify-dispatch", "telegram-link-code"]) {
  test(`visitors cannot invoke protected ${name}`, async () => {
    const response = await fetch(`${url}/functions/v1/${name}`, { method: "POST", headers, body: JSON.stringify({ notification_id: crypto.randomUUID(), message: "test" }) });
    expect([401, 403]).toContain(response.status);
  });
}

for (const [name, body] of [
  ["ensure_support_thread", { _tenant_id: crypto.randomUUID() }],
  ["cancel_reservation", { _id: crypto.randomUUID() }],
  ["analytics_cohort_retention", {}],
] as const) {
  test(`visitors cannot invoke protected ${name}`, async () => {
    const response = await fetch(`${url}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });
    expect(response.ok).toBe(false);
  });
}