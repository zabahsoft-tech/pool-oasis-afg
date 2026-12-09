/**
 * DOC_VARS — Variable catalog for the Branding Document Kit.
 *
 * This file is the single source of truth used by:
 *  - The editor's variable palette (autocomplete + click-to-insert).
 *  - The AI assistant's system prompt (so the LLM only references real, documented variables).
 *  - `buildContext()` in render.ts (fetches and shapes data per kind).
 *
 * Each variable carries: `type`, `sample` value, and a human/AI-readable `doc` comment.
 * If you add new fields here, also update `buildContext` to populate them.
 */

export type DocKind =
  | "pos_receipt"
  | "membership_invoice"
  | "package_invoice"
  | "refund_slip"
  | "membership_card"
  | "visit_pass"
  | "cashbox_report"
  | "expense_report"
  | "monthly_pnl"
  | "welcome_letter"
  | "overdue_notice"
  | "suspension_notice";

export type VarDef = {
  type: "string" | "string?" | "number" | "money" | "date" | "url" | "enum" | "array";
  sample: unknown;
  doc: string;
};

export type VarMap = Record<string, VarDef>;

// Shared branding variables every template can use.
const TENANT_VARS: VarMap = {
  "tenant.name":          { type: "string",  sample: "AquaPool Kabul",  doc: "Business / brand name. Put in the header." },
  "tenant.logo_url":      { type: "url",     sample: "https://placehold.co/120x40", doc: "Logo URL. Use inside <img src=\"{{tenant.logo_url}}\"/>." },
  "tenant.brand_color":   { type: "string",  sample: "#0ea5e9",         doc: "Primary brand color (hex). Use in CSS." },
  "tenant.city":          { type: "string?", sample: "Kabul",            doc: "City — usually in the address line." },
  "tenant.address":       { type: "string?", sample: "Shahr-e-Naw",      doc: "Street address." },
  "tenant.support_phone": { type: "string?", sample: "+93 70 000 0000",  doc: "Customer support phone." },
  "tenant.support_email": { type: "string?", sample: "support@x.af",     doc: "Customer support email." },
  "now":                  { type: "date",    sample: new Date().toISOString(), doc: "Render timestamp. Use {{format now \"YYYY-MM-DD HH:mm\"}}." },
};

const CUSTOMER_VARS: VarMap = {
  "customer.full_name":   { type: "string?", sample: "Ali Ahmadi",       doc: "Customer's display name." },
  "customer.member_code": { type: "string?", sample: "C-1042",           doc: "Short customer code printed on cards/passes." },
  "customer.phone":       { type: "string?", sample: "+93 70 111 2222",  doc: "Customer phone." },
  "customer.balance":     { type: "money",   sample: 1500,               doc: "Wallet balance in tenant's currency (integer minor units)." },
};

const SALE_VARS: VarMap = {
  "sale.number":       { type: "string", sample: "INV-000123", doc: "Human-readable sale number." },
  "sale.total":        { type: "money",  sample: 500,           doc: "Sale grand total. Wrap with {{money sale.total}}." },
  "sale.subtotal":     { type: "money",  sample: 500,           doc: "Sale subtotal before discounts." },
  "sale.discount":     { type: "money",  sample: 0,             doc: "Total discount applied." },
  "sale.items":        { type: "array",  sample: [{ name: "Goggles", qty: 2, price: 250, line_total: 500 }], doc: "Line items. Iterate with {{#each sale.items}}…{{/each}}." },
  "sale.items[].name": { type: "string", sample: "Goggles",     doc: "Item name (inside {{#each sale.items}})." },
  "sale.items[].qty":  { type: "number", sample: 2,             doc: "Item quantity." },
  "sale.items[].price":{ type: "money",  sample: 250,           doc: "Unit price." },
  "sale.items[].line_total": { type: "money", sample: 500,      doc: "qty × price." },
  "payment.method":    { type: "enum",   sample: "cash | card | wallet | other", doc: "Payment method." },
};

const MEMBERSHIP_VARS: VarMap = {
  "membership.package_name":   { type: "string",  sample: "Gold 10-visit",       doc: "Package name." },
  "membership.entries_total":  { type: "number",  sample: 10,                    doc: "Total entries on the membership." },
  "membership.entries_used":   { type: "number",  sample: 2,                     doc: "Entries already used." },
  "membership.expires_at":     { type: "date",    sample: "2026-12-31",          doc: "Expiry date." },
  "membership.starts_at":      { type: "date",    sample: "2026-06-01",          doc: "Start date." },
  "membership.price_paid":     { type: "money",   sample: 5000,                  doc: "Amount paid for this membership." },
};

const SHIFT_VARS: VarMap = {
  "shift.operator_name": { type: "string", sample: "Reza H.",    doc: "Cashbox operator full name." },
  "shift.opened_at":     { type: "date",   sample: "2026-06-29 09:00", doc: "Shift opening timestamp." },
  "shift.closed_at":     { type: "date",   sample: "2026-06-29 18:00", doc: "Shift closing timestamp." },
  "shift.opening_float": { type: "money",  sample: 1000,         doc: "Opening cash float." },
  "shift.expected_cash": { type: "money",  sample: 4500,         doc: "Expected cash at close." },
  "shift.closing_amount":{ type: "money",  sample: 4480,         doc: "Counted cash at close." },
  "shift.variance":      { type: "money",  sample: -20,          doc: "Closing - expected (negative = short)." },
};

const PNL_VARS: VarMap = {
  "period.label":          { type: "string", sample: "June 2026", doc: "Calendar-aware saved report period. Use this instead of printing year/month numbers; Solar users see the exact period range." },
  "period.year":           { type: "number", sample: 2026, doc: "Report year." },
  "period.month":          { type: "number", sample: 6,    doc: "Report month (1-12)." },
  "pnl.total_revenue":     { type: "money",  sample: 50000, doc: "Total revenue in period." },
  "pnl.total_expenses":    { type: "money",  sample: 32000, doc: "Total expenses in period." },
  "pnl.net_profit":        { type: "money",  sample: 18000, doc: "Net profit (revenue - expenses)." },
};

const EXPENSE_VARS: VarMap = {
  "expenses":           { type: "array", sample: [{ category: "utilities", amount: 1200, paid_at: "2026-06-10" }], doc: "Expense rows. Iterate with {{#each expenses}}." },
  "expenses[].category":{ type: "string", sample: "utilities", doc: "Expense category." },
  "expenses[].amount":  { type: "money",  sample: 1200,        doc: "Expense amount." },
  "expenses[].paid_at": { type: "date",   sample: "2026-06-10", doc: "When the expense was paid." },
};

const VISIT_VARS: VarMap = {
  "visit.entry_time":  { type: "date",   sample: "2026-06-29 14:00", doc: "Check-in time." },
  "visit.key_label":   { type: "string?",sample: "K-12",              doc: "Pool key/locker label." },
  "visit.qr_data":     { type: "string?",sample: "VISIT:abc123",      doc: "QR payload (encode in an <img> via your QR helper)." },
};

/**
 * Per-kind variable catalogs. Composed from the shared groups above.
 */
export const DOC_VARS: Record<DocKind, VarMap> = {
  pos_receipt:         { ...TENANT_VARS, ...CUSTOMER_VARS, ...SALE_VARS },
  membership_invoice:  { ...TENANT_VARS, ...CUSTOMER_VARS, ...SALE_VARS, ...MEMBERSHIP_VARS },
  package_invoice:     { ...TENANT_VARS, ...CUSTOMER_VARS, ...SALE_VARS },
  refund_slip:         { ...TENANT_VARS, ...CUSTOMER_VARS, ...SALE_VARS },
  membership_card:     { ...TENANT_VARS, ...CUSTOMER_VARS, ...MEMBERSHIP_VARS },
  visit_pass:          { ...TENANT_VARS, ...CUSTOMER_VARS, ...VISIT_VARS },
  cashbox_report:      { ...TENANT_VARS, ...SHIFT_VARS },
  expense_report:      { ...TENANT_VARS, ...EXPENSE_VARS },
  monthly_pnl:         { ...TENANT_VARS, ...PNL_VARS },
  welcome_letter:      { ...TENANT_VARS, ...CUSTOMER_VARS },
  overdue_notice:      { ...TENANT_VARS, ...CUSTOMER_VARS },
  suspension_notice:   { ...TENANT_VARS, ...CUSTOMER_VARS },
};

export const DOC_KIND_LABELS: Record<DocKind, string> = {
  pos_receipt: "POS Receipt",
  membership_invoice: "Membership Invoice",
  package_invoice: "Package Invoice",
  refund_slip: "Refund Slip",
  membership_card: "Membership Card",
  visit_pass: "Visit Pass",
  cashbox_report: "Cashbox Report",
  expense_report: "Expense Report",
  monthly_pnl: "Monthly P&L",
  welcome_letter: "Welcome Letter",
  overdue_notice: "Overdue Notice",
  suspension_notice: "Suspension Notice",
};

/**
 * Build a sample context object for live preview using the `sample` values
 * declared above. Handles dotted paths and array-indexed paths.
 */
export function sampleContextFor(kind: DocKind): Record<string, unknown> {
  const out: any = {};
  for (const [path, def] of Object.entries(DOC_VARS[kind])) {
    if (path.includes("[]")) continue; // array item descriptors are illustrative only
    const segs = path.split(".");
    let cur = out;
    for (let i = 0; i < segs.length - 1; i++) {
      cur[segs[i]] = cur[segs[i]] ?? {};
      cur = cur[segs[i]];
    }
    cur[segs[segs.length - 1]] = def.sample;
  }
  return out;
}

/**
 * Build the AI-prompt-ready variable reference for a given kind.
 * Returned text is plain markdown the LLM can paste into its reasoning.
 */
export function variableReferenceMarkdown(kind: DocKind): string {
  const lines = [`# Available variables for "${DOC_KIND_LABELS[kind]}"`];
  for (const [path, def] of Object.entries(DOC_VARS[kind])) {
    lines.push(`- \`{{${path}}}\` *(${def.type})* — ${def.doc}`);
  }
  lines.push("");
  lines.push("Helpers: `{{format date \"YYYY-MM-DD HH:mm\"}}`, `{{money amount}}`, `{{#each list}}…{{/each}}`, `{{#if cond}}…{{/if}}`.");
  return lines.join("\n");
}
