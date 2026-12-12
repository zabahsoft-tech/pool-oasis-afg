import { appDateTime } from '@/lib/dates/calendar';
import i18n from "@/i18n";
import { safePrintColor } from "@/lib/security/printColor";

export type ReceiptFormat = "thermal" | "a4";

interface ReceiptTenant {
  name: string;
  phone?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  email?: string | null;
  tax_id?: string | null;
  logo_url?: string | null;
  header?: string | null;
  footer?: string | null;
  brand_color?: string | null;
}

interface ReceiptData {
  tenant: ReceiptTenant;
  saleId: string;
  date: string;
  customer?: string | null;
  memberCode?: string | null;
  payment: string;
  items: { name: string; qty: number; unit_price: number; line_total: number }[];
  subtotal: number;
  discount: number;
  discountPercent?: number;
  total: number;
  format?: ReceiptFormat;
  status?: "completed" | "voided";
  direction?: "ltr" | "rtl";
  voidedLabel?: string;
}

export function printReceipt(r: ReceiptData) {
  const format: ReceiptFormat = r.format ?? "thermal";
  const w = window.open("", "_blank", format === "a4" ? "width=900,height=1100" : "width=400,height=600");
  if (!w) return;
  const brand = safePrintColor(r.tenant.brand_color);
  const rows = r.items
    .map(
      (i) =>
        `<tr><td>${escapeHtml(i.name)}</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">${i.unit_price}</td><td style="text-align:right">${i.line_total}</td></tr>`,
    )
    .join("");
  const contactLine = [r.tenant.address || r.tenant.city, r.tenant.phone, r.tenant.website]
    .filter((x): x is string => !!x).map(escapeHtml).join(" · ");

  const thermalCss = `
    body { font-family: ui-monospace, monospace; max-width: 320px; margin: 0 auto; padding: 16px; color: #111; }
    h1 { font-size: 16px; text-align: center; margin: 0 0 4px; color: ${brand}; }
    .muted { color: #666; font-size: 11px; text-align: center; }
    .logo { display:block; margin: 0 auto 6px; max-width: 120px; max-height: 80px; object-fit: contain; }
    hr { border: none; border-top: 1px dashed #999; margin: 8px 0; }
    table { width: 100%; font-size: 12px; border-collapse: collapse; }
    th, td { padding: 2px 0; }
    .totals { font-size: 13px; }
    .totals .grand { font-weight: bold; font-size: 16px; border-top: 2px solid ${brand}; padding-top: 4px; margin-top: 4px; color: ${brand}; }
    .row { display: flex; justify-content: space-between; }
    .header-note, .footer-note { font-size: 11px; text-align: center; white-space: pre-line; margin-top: 4px; }
    @media print { @page { size: 80mm auto; margin: 4mm; } button { display: none; } }
  `;
  const a4Css = `
    body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; max-width: 720px; margin: 0 auto; padding: 32px; color: #111; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 3px solid ${brand}; padding-bottom: 16px; }
    .head h1 { margin: 0 0 4px; color: ${brand}; font-size: 26px; }
    .head .muted { color: #555; font-size: 13px; line-height: 1.4; }
    .logo { max-width: 140px; max-height: 100px; object-fit: contain; }
    .meta { display: flex; justify-content: space-between; margin: 18px 0; font-size: 13px; color: #444; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 12px; }
    th { text-align: left; border-bottom: 2px solid ${brand}; padding: 8px 6px; color: ${brand}; }
    td { border-bottom: 1px solid #eee; padding: 8px 6px; }
    .totals { margin-top: 18px; margin-inline-start: auto; width: 50%; font-size: 14px; }
    .row { display: flex; justify-content: space-between; padding: 4px 0; }
    .grand { font-weight: bold; font-size: 18px; border-top: 2px solid ${brand}; margin-top: 6px; padding-top: 6px; color: ${brand}; }
    .note { margin-top: 20px; white-space: pre-line; font-size: 13px; color: #444; }
    .footer-note { margin-top: 36px; text-align: center; color: #555; white-space: pre-line; border-top: 1px dashed #ccc; padding-top: 12px; }
    @media print { @page { size: A4; margin: 16mm; } button { display: none; } }
  `;

  const discountRow = r.discount
    ? `<div class="row"><span>Discount${r.discountPercent ? ` (${r.discountPercent}%)` : ""}</span><span>-${r.discount} ؋</span></div>`
    : "";
  const voidedBanner = r.status === "voided"
    ? `<div style="margin:12px 0;padding:8px;border:2px solid #b91c1c;color:#b91c1c;text-align:center;font-weight:bold">${escapeHtml(r.voidedLabel ?? "Voided")}</div>`
    : "";

  const thermalBody = `
    ${voidedBanner}
    ${r.tenant.logo_url ? `<img class="logo" src="${escapeAttr(r.tenant.logo_url)}" alt="logo" />` : ""}
    <h1>${escapeHtml(r.tenant.name)}</h1>
    ${contactLine ? `<div class="muted">${contactLine}</div>` : ""}
    ${r.tenant.email ? `<div class="muted">${escapeHtml(r.tenant.email)}</div>` : ""}
    ${r.tenant.tax_id ? `<div class="muted">Tax ID: ${escapeHtml(r.tenant.tax_id)}</div>` : ""}
    ${r.tenant.header ? `<div class="header-note">${escapeHtml(r.tenant.header)}</div>` : ""}
    <hr />
    <div class="muted">${appDateTime(new Date(r.date))}</div>
    <div class="muted">#${r.saleId.slice(0, 8)}</div>
    ${r.customer ? `<div class="muted">${escapeHtml(r.customer)}${r.memberCode ? " · " + escapeHtml(r.memberCode) : ""}</div>` : ""}
    <hr />
    <table>
      <thead><tr><th style="text-align:left">Item</th><th>Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <hr />
    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${r.subtotal} ؋</span></div>
      ${discountRow}
      <div class="row"><span>Payment</span><span>${escapeHtml(r.payment)}</span></div>
      <div class="row grand"><span>TOTAL</span><span>${r.total} ؋</span></div>
    </div>
    <hr />
    <div class="footer-note">${r.tenant.footer ? escapeHtml(r.tenant.footer) : "Thank you!"}</div>
  `;

  const a4Body = `
    ${voidedBanner}
    <div class="head">
      <div>
        <h1>${escapeHtml(r.tenant.name)}</h1>
        <div class="muted">
          ${contactLine ? contactLine + "<br/>" : ""}
          ${r.tenant.email ? escapeHtml(r.tenant.email) + "<br/>" : ""}
          ${r.tenant.tax_id ? "Tax ID: " + escapeHtml(r.tenant.tax_id) : ""}
        </div>
      </div>
      ${r.tenant.logo_url ? `<img class="logo" src="${escapeAttr(r.tenant.logo_url)}" alt="logo" />` : ""}
    </div>
    <div class="meta">
      <div>
        <div><strong>Receipt</strong> #${r.saleId.slice(0, 8)}</div>
        <div>${appDateTime(new Date(r.date))}</div>
      </div>
      <div style="text-align:end">
        ${r.customer ? `<div><strong>${escapeHtml(r.customer)}</strong></div>` : ""}
        ${r.memberCode ? `<div>${escapeHtml(r.memberCode)}</div>` : ""}
        <div>Payment: ${escapeHtml(r.payment)}</div>
      </div>
    </div>
    ${r.tenant.header ? `<div class="note">${escapeHtml(r.tenant.header)}</div>` : ""}
    <table>
      <thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${r.subtotal} ؋</span></div>
      ${discountRow}
      <div class="row grand"><span>TOTAL</span><span>${r.total} ؋</span></div>
    </div>
    <div class="footer-note">${r.tenant.footer ? escapeHtml(r.tenant.footer) : "Thank you for your business!"}</div>
  `;

  w.document.write(`<!doctype html>
<html lang="${escapeAttr(i18n.language)}" dir="${r.direction ?? "ltr"}"><head><meta charset="utf-8"><title>Receipt ${r.saleId.slice(0, 8)}</title>
<style>${format === "a4" ? a4Css : thermalCss}</style></head>
<body>
${format === "a4" ? a4Body : thermalBody}
<div style="text-align:center; margin-top: 16px;">
  <button onclick="window.print()">Print</button>
</div>
<script>window.onload = () => setTimeout(() => window.print(), 200);</script>
</body></html>`);
  w.document.close();
}

function escapeHtml(s: string) {
  return (s ?? "").toString().replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string),
  );
}
function escapeAttr(s: string) { return escapeHtml(s); }

/**
 * Fetch a sale + tenant and print the receipt using the tenant's default
 * format (thermal/a4). Pass `format` to override.
 */
export async function printSaleReceipt(saleId: string, format?: ReceiptFormat) {
  const { supabase } = await import("@/integrations/supabase/client");
  const { resolveLogoUrl } = await import("@/lib/tenantLogo");
  const { data: sale } = await supabase
    .from("sales")
    .select("*, customers(full_name, member_code)")
    .eq("id", saleId)
    .maybeSingle();
  if (!sale) return;
  const { data: items } = await supabase
    .from("sale_items")
    .select("qty, unit_price, line_total, kind, products(name), packages(name)")
    .eq("sale_id", saleId);
  const { data: tenantRow } = await supabase
    .from("tenants")
    .select("name, phone, city, address, website, email, tax_id, logo_url, receipt_header, receipt_footer, brand_color, receipt_format")
    .eq("id", (sale as any).tenant_id)
    .maybeSingle();
  const logoUrl = await resolveLogoUrl((tenantRow as any)?.logo_url ?? null);
  const subt = (sale as any).subtotal || 0;
  const disc = (sale as any).discount || 0;
  const pct = subt > 0 && disc > 0 ? Math.round((disc * 100) / subt) : undefined;
  const fmt: ReceiptFormat = format ?? (((tenantRow as any)?.receipt_format as ReceiptFormat) || "thermal");
  const paymentLabels: Record<string, string> = { cash: i18n.t("pos.cash"), card: i18n.t("pos.card"), other: i18n.t("pos.otherPay") };
  printReceipt({
    format: fmt,
    tenant: {
      name: (tenantRow as any)?.name ?? "",
      phone: (tenantRow as any)?.phone,
      city: (tenantRow as any)?.city,
      address: (tenantRow as any)?.address,
      website: (tenantRow as any)?.website,
      email: (tenantRow as any)?.email,
      tax_id: (tenantRow as any)?.tax_id,
      logo_url: logoUrl,
      header: (tenantRow as any)?.receipt_header,
      footer: (tenantRow as any)?.receipt_footer,
      brand_color: (tenantRow as any)?.brand_color,
    },
    saleId: (sale as any).id,
    date: (sale as any).created_at,
    customer: (sale as any).customers?.full_name ?? null,
    memberCode: (sale as any).customers?.member_code ?? null,
    payment: paymentLabels[(sale as any).payment_method] ?? (sale as any).payment_method,
    items: (items ?? []).map((i: any) => ({
      name: i.products?.name ?? i.packages?.name ?? (i.kind === "entry" ? i18n.t("pos.entryLine") : i.kind === "locker" ? i18n.t("lockers.title") : "—"),
      qty: i.qty,
      unit_price: i.unit_price,
      line_total: i.line_total,
    })),
    subtotal: subt,
    discount: disc,
    discountPercent: pct,
    total: (sale as any).total,
    status: (sale as any).status,
    direction: i18n.dir(),
    voidedLabel: i18n.t("pos.voided"),
  });
}
