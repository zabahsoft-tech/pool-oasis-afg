import { describe, expect, it } from "vitest";
import { visitPaymentSummary } from "../src/lib/visits/visitPayments";

const v = { id: "v1", customer_id: "c1", entry_time: "2026-12-07T08:00:00Z", exit_time: "2026-12-07T10:00:00Z", payment_due: false };

describe("visit payment summary", () => {
  it("adds paid sales during the visit and unpaid tab charges", () => {
    const s = visitPaymentSummary(v,
      [{ visit_id: "v1", line_total: 200, settled_sale_id: null }, { visit_id: "v1", line_total: 100, settled_sale_id: "s9" }],
      [{ id: "s1", customer_id: "c1", created_at: "2026-12-07T08:01:00Z", total: 300, status: "completed" },
       { id: "s9", customer_id: "c1", created_at: "2026-12-07T10:00:00Z", total: 100, status: "completed" },
       { id: "s2", customer_id: "c1", created_at: "2026-12-07T15:00:00Z", total: 999, status: "completed" },
       { id: "s3", customer_id: "c1", created_at: "2026-12-07T09:00:00Z", total: 50, status: "voided" }]);
    expect(s).toEqual({ paid: 400, unpaid: 200, total: 600, entryDue: false });
  });
});
