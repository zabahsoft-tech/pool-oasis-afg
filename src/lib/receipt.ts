interface ReceiptTenant {
  name: string;
  phone?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  email?: string | null;
  tax_id?: string | null;
  logo_url?: string | null; // resolved (signed/public) URL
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
  total: number;
}

export function printReceipt(r: ReceiptData) {
  const w = window.open("", "_blank", "width=400,height=600");
  if (!w) return;
  const brand = r.tenant.brand_color || "#0f172a";
  const rows = r.items
    .map(
      (i) =>
        `<tr><td>${escapeHtml(i.name)}</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">${i.unit_price}</td><td style="text-align:right">${i.line_total}</td></tr>`,
    )
    .join("");
  const contactLine = [r.tenant.address || r.tenant.city, r.tenant.phone, r.tenant.website]
    .filter((x): x is string => !!x).map(escapeHtml).join(" · ");
  w.document.write(`<!doctype html>
<html><head><meta charset="utf-8"><title>Receipt ${r.saleId.slice(0, 8)}</title>
<style>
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
  .header-note { font-size: 11px; text-align: center; white-space: pre-line; margin-top: 4px; }
  .footer-note { font-size: 11px; text-align: center; white-space: pre-line; margin-top: 6px; }
  @media print { @page { margin: 6mm; } button { display: none; } }
</style></head>
<body>
  ${r.tenant.logo_url ? `<img class="logo" src="${escapeAttr(r.tenant.logo_url)}" alt="logo" />` : ""}
  <h1>${escapeHtml(r.tenant.name)}</h1>
  ${contactLine ? `<div class="muted">${contactLine}</div>` : ""}
  ${r.tenant.email ? `<div class="muted">${escapeHtml(r.tenant.email)}</div>` : ""}
  ${r.tenant.tax_id ? `<div class="muted">Tax ID: ${escapeHtml(r.tenant.tax_id)}</div>` : ""}
  ${r.tenant.header ? `<div class="header-note">${escapeHtml(r.tenant.header)}</div>` : ""}
  <hr />
  <div class="muted">${new Date(r.date).toLocaleString()}</div>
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
    ${r.discount ? `<div class="row"><span>Discount</span><span>-${r.discount} ؋</span></div>` : ""}
    <div class="row"><span>Payment</span><span>${escapeHtml(r.payment)}</span></div>
    <div class="row grand"><span>TOTAL</span><span>${r.total} ؋</span></div>
  </div>
  <hr />
  <div class="footer-note">${r.tenant.footer ? escapeHtml(r.tenant.footer) : "Thank you!"}</div>
  <div style="text-align:center; margin-top: 12px;">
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
