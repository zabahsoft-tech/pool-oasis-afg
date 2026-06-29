/**
 * Ready-to-use, modern document template presets.
 *
 * Each preset is a curated combination of HTML + CSS + paper size for a
 * specific DocKind. The editor's "Template gallery" lets users instantly
 * spin one up; they can then tweak it in the editor or via AI.
 *
 * All templates use the brand color via inline `var(--brand)` / `{{tenant.brand_color}}`
 * and rely only on documented variables from `variables.ts` so they render
 * correctly with the sample context.
 */

import type { DocKind } from "./variables";
import type { DocumentTemplate } from "./store";

export type DocPreset = {
  id: string;            // stable preset id
  kind: DocKind;
  name: string;          // default name when applied (also used as i18n key suggestion)
  tagline: string;       // short marketing-style description for the gallery card
  style: "minimal" | "luxe" | "playful" | "corporate" | "ticket" | "mono";
  paper: DocumentTemplate["paper"];
  accent: string;        // hex used in the gallery thumbnail
  html: string;
  css: string;
};

/* ---------- POS RECEIPTS (80mm) ---------- */

const POS_MINIMAL: DocPreset = {
  id: "pos-minimal",
  kind: "pos_receipt",
  name: "Crisp Mono Receipt",
  tagline: "Tight, monospace, kiosk-friendly receipt with a clean total bar.",
  style: "mono",
  paper: "receipt80",
  accent: "#111827",
  html: `
<div class="r">
  <header>
    <img src="{{tenant.logo_url}}" alt="{{tenant.name}}" />
    <h1>{{tenant.name}}</h1>
    <p class="muted">{{tenant.address}} · {{tenant.city}}</p>
  </header>
  <hr/>
  <div class="row"><span>#</span><strong>{{sale.number}}</strong></div>
  <div class="row"><span>{{format now "YYYY-MM-DD HH:mm"}}</span><span>{{payment.method}}</span></div>
  <hr class="dash"/>
  <table>
    {{#each sale.items}}
      <tr><td>{{name}}</td><td class="r">×{{qty}}</td><td class="r">{{money line_total}}</td></tr>
    {{/each}}
  </table>
  <hr class="dash"/>
  <div class="row"><span>Subtotal</span><span>{{money sale.subtotal}}</span></div>
  {{#if sale.discount}}<div class="row"><span>Discount</span><span>− {{money sale.discount}}</span></div>{{/if}}
  <div class="total">TOTAL <strong>{{money sale.total}}</strong></div>
  <p class="thx">Thank you · {{tenant.support_phone}}</p>
</div>`,
  css: `
.r{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#111;padding:6mm}
.r header{text-align:center}
.r img{max-height:34px;margin:0 auto 4px;display:block}
.r h1{font-size:14px;margin:0;letter-spacing:.06em;text-transform:uppercase}
.r .muted{color:#666;font-size:10px;margin:2px 0 0}
.r hr{border:0;border-top:1px solid #111;margin:6px 0}
.r .dash{border-top:1px dashed #999}
.r .row{display:flex;justify-content:space-between;margin:2px 0}
.r table{width:100%;border-collapse:collapse}
.r td{padding:1px 0;vertical-align:top}
.r td.r{text-align:right;white-space:nowrap}
.r .total{display:flex;justify-content:space-between;align-items:center;border-top:2px solid #111;border-bottom:2px solid #111;padding:6px 0;margin:8px 0;font-size:14px;letter-spacing:.05em}
.r .thx{text-align:center;color:#666;font-size:10px;margin-top:10px}
`,
};

const POS_LUXE: DocPreset = {
  id: "pos-luxe",
  kind: "pos_receipt",
  name: "Luxe Boutique Receipt",
  tagline: "Soft serif, generous spacing — feels like a high-end concept store.",
  style: "luxe",
  paper: "receipt80",
  accent: "#0f172a",
  html: `
<div class="r" style="--brand: {{tenant.brand_color}}">
  <header>
    <div class="mark"></div>
    <h1>{{tenant.name}}</h1>
    <p class="sub">— since today —</p>
  </header>
  <p class="meta">{{sale.number}} · {{format now "MMM D, YYYY"}}</p>
  <ul>
    {{#each sale.items}}
      <li><span>{{name}} <em>×{{qty}}</em></span><span>{{money line_total}}</span></li>
    {{/each}}
  </ul>
  <div class="total"><span>Total</span><span>{{money sale.total}}</span></div>
  <p class="signed">Paid via {{payment.method}}</p>
  <p class="thx">— Thank you for visiting —</p>
</div>`,
  css: `
.r{font-family:'Cormorant Garamond',Georgia,serif;color:#1f2937;padding:8mm 6mm;font-size:13px}
.r header{text-align:center;margin-bottom:14px}
.r .mark{width:30px;height:1px;background:var(--brand,#0f172a);margin:0 auto 10px}
.r h1{font-size:18px;letter-spacing:.18em;text-transform:uppercase;margin:0;font-weight:500}
.r .sub{font-style:italic;color:#6b7280;margin:4px 0 0;font-size:11px;letter-spacing:.1em}
.r .meta{text-align:center;color:#6b7280;font-size:11px;letter-spacing:.08em}
.r ul{list-style:none;padding:0;margin:14px 0;border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb}
.r li{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px dotted #e5e7eb}
.r li:last-child{border-bottom:0}
.r em{color:#9ca3af;font-style:normal;font-size:11px;margin-inline-start:4px}
.r .total{display:flex;justify-content:space-between;margin-top:12px;font-size:16px;letter-spacing:.1em;text-transform:uppercase}
.r .signed{text-align:center;color:#6b7280;font-size:11px;margin-top:6px}
.r .thx{text-align:center;font-style:italic;color:var(--brand,#0f172a);margin-top:14px;font-size:12px;letter-spacing:.1em}
`,
};

/* ---------- INVOICES (A4) ---------- */

const INVOICE_MODERN: DocPreset = {
  id: "invoice-modern",
  kind: "membership_invoice",
  name: "Modern Brand Invoice",
  tagline: "Bold brand bar, soft cards, perfect for premium memberships.",
  style: "minimal",
  paper: "a4",
  accent: "#2563eb",
  html: `
<div class="inv" style="--brand: {{tenant.brand_color}}">
  <div class="topbar"></div>
  <header>
    <div>
      <img src="{{tenant.logo_url}}" class="logo"/>
      <h1>{{tenant.name}}</h1>
      <p class="muted">{{tenant.address}} · {{tenant.city}}<br/>{{tenant.support_email}} · {{tenant.support_phone}}</p>
    </div>
    <div class="right">
      <div class="chip">INVOICE</div>
      <h2>{{sale.number}}</h2>
      <p class="muted">Issued {{format now "MMM D, YYYY"}}</p>
    </div>
  </header>

  <section class="bill">
    <h3>Billed to</h3>
    <p><strong>{{customer.full_name}}</strong><br/>{{customer.phone}}<br/>Member #{{customer.member_code}}</p>
  </section>

  <table>
    <thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit</th><th class="r">Amount</th></tr></thead>
    <tbody>
      {{#each sale.items}}
        <tr><td>{{name}}</td><td class="r">{{qty}}</td><td class="r">{{money price}}</td><td class="r">{{money line_total}}</td></tr>
      {{/each}}
    </tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal</span><span>{{money sale.subtotal}}</span></div>
    {{#if sale.discount}}<div><span>Discount</span><span>− {{money sale.discount}}</span></div>{{/if}}
    <div class="grand"><span>Total due</span><span>{{money sale.total}}</span></div>
  </div>

  <footer>
    <p>Thank you for being a member. Paid via <strong>{{payment.method}}</strong>.</p>
    <p class="muted">Questions? {{tenant.support_email}}</p>
  </footer>
</div>`,
  css: `
.inv{font-family:'Inter',ui-sans-serif,system-ui,sans-serif;color:#111827;padding:18mm 16mm;position:relative;background:#fff}
.inv .topbar{position:absolute;inset:0 0 auto 0;height:8mm;background:var(--brand,#2563eb)}
.inv header{display:flex;justify-content:space-between;align-items:flex-start;margin-top:12mm;gap:24px}
.inv .logo{max-height:42px;display:block;margin-bottom:10px}
.inv h1{font-size:18px;margin:0;font-weight:700;letter-spacing:-.01em}
.inv .muted{color:#6b7280;font-size:12px;margin:6px 0;line-height:1.55}
.inv .right{text-align:right}
.inv .chip{display:inline-block;padding:3px 10px;border-radius:999px;background:color-mix(in srgb,var(--brand,#2563eb) 12%,white);color:var(--brand,#2563eb);font-size:11px;font-weight:600;letter-spacing:.1em}
.inv h2{font-size:22px;margin:8px 0 0;font-weight:700;font-feature-settings:"tnum"}
.inv .bill{margin:22px 0 14px;padding:14px 16px;background:#f9fafb;border-radius:12px}
.inv .bill h3{margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#6b7280;font-weight:600}
.inv table{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px}
.inv th{text-align:left;padding:10px 8px;border-bottom:2px solid #111827;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#374151}
.inv td{padding:10px 8px;border-bottom:1px solid #f1f5f9}
.inv .r{text-align:right;font-feature-settings:"tnum"}
.inv .totals{margin-top:18px;margin-inline-start:auto;width:46%;font-size:13px}
.inv .totals>div{display:flex;justify-content:space-between;padding:6px 4px}
.inv .totals .grand{margin-top:6px;padding-top:12px;border-top:2px solid #111827;font-size:16px;font-weight:700;color:var(--brand,#2563eb)}
.inv footer{margin-top:32px;padding-top:14px;border-top:1px dashed #e5e7eb;font-size:12px;color:#374151}
.inv footer .muted{margin-top:4px}
`,
};

const INVOICE_CORPORATE: DocPreset = {
  id: "invoice-corporate",
  kind: "package_invoice",
  name: "Corporate Slate Invoice",
  tagline: "Two-column dossier feel with strong typographic hierarchy.",
  style: "corporate",
  paper: "a4",
  accent: "#0f172a",
  html: `
<div class="doc" style="--brand: {{tenant.brand_color}}">
  <aside>
    <img src="{{tenant.logo_url}}" class="logo"/>
    <h1>{{tenant.name}}</h1>
    <div class="block">
      <h4>From</h4>
      <p>{{tenant.address}}<br/>{{tenant.city}}<br/>{{tenant.support_phone}}<br/>{{tenant.support_email}}</p>
    </div>
    <div class="block">
      <h4>Billed to</h4>
      <p><strong>{{customer.full_name}}</strong><br/>{{customer.phone}}<br/>#{{customer.member_code}}</p>
    </div>
    <div class="block">
      <h4>Issued</h4>
      <p>{{format now "MMM D, YYYY"}}</p>
    </div>
  </aside>
  <main>
    <div class="head">
      <div class="rule"></div>
      <h2>Invoice</h2>
      <p class="num">{{sale.number}}</p>
    </div>
    <table>
      <thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead>
      <tbody>
        {{#each sale.items}}
          <tr><td>{{name}}</td><td class="r">{{qty}}</td><td class="r">{{money price}}</td><td class="r">{{money line_total}}</td></tr>
        {{/each}}
      </tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>{{money sale.subtotal}}</span></div>
      {{#if sale.discount}}<div><span>Discount</span><span>− {{money sale.discount}}</span></div>{{/if}}
      <div class="grand"><span>Amount due</span><span>{{money sale.total}}</span></div>
    </div>
    <p class="note">Payment received via {{payment.method}}. This document is your official receipt.</p>
  </main>
</div>`,
  css: `
.doc{font-family:'Inter',system-ui,sans-serif;color:#0f172a;display:flex;min-height:260mm}
.doc aside{width:34%;background:var(--brand,#0f172a);color:#fff;padding:18mm 12mm}
.doc aside .logo{max-height:36px;filter:brightness(0) invert(1);margin-bottom:14px}
.doc aside h1{font-size:18px;margin:0 0 24px;font-weight:700;letter-spacing:-.01em}
.doc aside h4{font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:rgba(255,255,255,.6);margin:0 0 4px;font-weight:600}
.doc aside .block{margin-bottom:18px;font-size:12px;line-height:1.55;color:rgba(255,255,255,.92)}
.doc main{flex:1;padding:18mm 14mm}
.doc .head{margin-bottom:24px}
.doc .rule{width:36px;height:3px;background:var(--brand,#0f172a);margin-bottom:14px}
.doc h2{font-size:34px;margin:0;font-weight:800;letter-spacing:-.02em}
.doc .num{margin:4px 0 0;color:#64748b;font-size:13px;letter-spacing:.08em}
.doc table{width:100%;border-collapse:collapse;font-size:13px}
.doc th{text-align:left;padding:12px 6px;border-bottom:2px solid #0f172a;font-size:11px;text-transform:uppercase;letter-spacing:.1em}
.doc td{padding:10px 6px;border-bottom:1px solid #e2e8f0}
.doc .r{text-align:right;font-feature-settings:"tnum"}
.doc .totals{margin-top:18px;margin-inline-start:auto;width:54%;font-size:13px}
.doc .totals>div{display:flex;justify-content:space-between;padding:6px 4px}
.doc .totals .grand{margin-top:6px;padding-top:12px;border-top:2px solid #0f172a;font-size:18px;font-weight:800}
.doc .note{margin-top:30px;font-size:12px;color:#475569;border-inline-start:3px solid var(--brand,#0f172a);padding-inline-start:12px}
`,
};

/* ---------- MEMBERSHIP CARD ---------- */

const CARD_GRADIENT: DocPreset = {
  id: "card-gradient",
  kind: "membership_card",
  name: "Aurora Member Card",
  tagline: "Credit-card sized, soft gradient with glassy chip — feels premium.",
  style: "luxe",
  paper: "card",
  accent: "#6366f1",
  html: `
<div class="card" style="--brand: {{tenant.brand_color}}">
  <div class="shine"></div>
  <div class="row top">
    <span class="brand">{{tenant.name}}</span>
    <span class="tag">MEMBER</span>
  </div>
  <div class="chip"><span></span></div>
  <div class="name">{{customer.full_name}}</div>
  <div class="row bottom">
    <div><label>NO.</label><div class="val">{{customer.member_code}}</div></div>
    <div><label>VALID</label><div class="val">{{format membership.expires_at "MMM YYYY"}}</div></div>
  </div>
</div>`,
  css: `
.card{width:85.6mm;height:53.98mm;border-radius:14px;padding:14px 16px;color:#fff;position:relative;overflow:hidden;
  background:linear-gradient(135deg,var(--brand,#6366f1) 0%, #0f172a 100%);
  font-family:'Inter',system-ui,sans-serif;box-shadow:0 12px 30px -10px rgba(15,23,42,.45)}
.card .shine{position:absolute;inset:-40% -10% auto auto;width:140%;height:160%;background:radial-gradient(closest-side,rgba(255,255,255,.25),transparent 70%);transform:rotate(15deg)}
.card .row{display:flex;justify-content:space-between;align-items:center;position:relative}
.card .brand{font-weight:700;letter-spacing:.04em;font-size:12px;text-transform:uppercase}
.card .tag{font-size:9px;letter-spacing:.2em;border:1px solid rgba(255,255,255,.5);padding:2px 6px;border-radius:999px}
.card .chip{margin:14px 0 6px;width:34px;height:24px;border-radius:5px;background:linear-gradient(135deg,#fde68a,#f59e0b);position:relative;box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)}
.card .chip span{position:absolute;inset:4px;border:1px solid rgba(0,0,0,.25);border-radius:3px}
.card .name{font-size:15px;font-weight:600;letter-spacing:.02em;margin-bottom:10px;position:relative}
.card .bottom label{font-size:8px;letter-spacing:.18em;color:rgba(255,255,255,.65);display:block}
.card .bottom .val{font-size:12px;font-weight:600;letter-spacing:.06em;margin-top:1px}
`,
};

const CARD_TICKET: DocPreset = {
  id: "pass-ticket",
  kind: "visit_pass",
  name: "Festival Pass Ticket",
  tagline: "Perforated ticket with stub — playful, scannable, memorable.",
  style: "ticket",
  paper: "card",
  accent: "#0ea5e9",
  html: `
<div class="t" style="--brand: {{tenant.brand_color}}">
  <div class="main">
    <div class="kicker">ADMIT ONE</div>
    <h1>{{tenant.name}}</h1>
    <div class="who">{{customer.full_name}}</div>
    <div class="meta">
      <span>Pass #{{customer.member_code}}</span>
      <span>{{format now "MMM D"}}</span>
    </div>
  </div>
  <div class="stub">
    <div class="qr"></div>
    <div class="stubtxt">{{membership.entries_used}}/{{membership.entries_total}}</div>
  </div>
</div>`,
  css: `
.t{width:170mm;height:60mm;display:flex;font-family:'Inter',system-ui,sans-serif;color:#fff;
  background:linear-gradient(120deg,var(--brand,#0ea5e9),#1e3a8a);border-radius:14px;overflow:hidden;
  box-shadow:0 12px 30px -10px rgba(15,23,42,.5)}
.t .main{flex:1;padding:14px 18px;display:flex;flex-direction:column;justify-content:space-between}
.t .kicker{font-size:10px;letter-spacing:.3em;font-weight:700;opacity:.85}
.t h1{font-size:22px;margin:0;font-weight:800;letter-spacing:-.01em}
.t .who{font-size:16px;font-weight:600;opacity:.95}
.t .meta{display:flex;justify-content:space-between;font-size:11px;letter-spacing:.06em;opacity:.85}
.t .stub{width:54mm;border-inline-start:2px dashed rgba(255,255,255,.55);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:10px;background:rgba(0,0,0,.15)}
.t .qr{width:34mm;height:34mm;background:
  conic-gradient(#fff 0 25%,transparent 0 50%,#fff 0 75%,transparent 0) 0 0/8mm 8mm,
  conic-gradient(transparent 0 25%,#fff 0 50%,transparent 0 75%,#fff 0) 4mm 4mm/8mm 8mm,
  #0b1220;border-radius:6px;border:3px solid #fff}
.t .stubtxt{font-size:13px;font-weight:700;letter-spacing:.1em}
`,
};

/* ---------- REPORTS ---------- */

const REPORT_DASHBOARD: DocPreset = {
  id: "report-dashboard",
  kind: "cashbox_report",
  name: "Dashboard Cashbox Report",
  tagline: "KPI cards + table layout, like a printed analytics dashboard.",
  style: "minimal",
  paper: "a4",
  accent: "#16a34a",
  html: `
<div class="rep" style="--brand: {{tenant.brand_color}}">
  <header>
    <div>
      <p class="eyebrow">Cashbox report</p>
      <h1>{{shift.operator_name}}</h1>
      <p class="muted">{{format shift.opened_at "MMM D, HH:mm"}} → {{format shift.closed_at "HH:mm"}}</p>
    </div>
    <img src="{{tenant.logo_url}}" class="logo"/>
  </header>

  <section class="kpis">
    <div class="kpi"><span>Opening float</span><strong>{{money shift.opening_float}}</strong></div>
    <div class="kpi"><span>Cash in</span><strong>{{money shift.cash_in}}</strong></div>
    <div class="kpi"><span>Cash out</span><strong>{{money shift.cash_out}}</strong></div>
    <div class="kpi accent"><span>Expected</span><strong>{{money shift.expected_close}}</strong></div>
  </section>

  <h2>Movement</h2>
  <table>
    <thead><tr><th>Time</th><th>Type</th><th>Note</th><th class="r">Amount</th></tr></thead>
    <tbody>
      {{#each shift.movements}}
        <tr><td>{{format at "HH:mm"}}</td><td>{{type}}</td><td>{{note}}</td><td class="r">{{money amount}}</td></tr>
      {{/each}}
    </tbody>
  </table>

  <footer>Generated {{format now "YYYY-MM-DD HH:mm"}} · {{tenant.name}}</footer>
</div>`,
  css: `
.rep{font-family:'Inter',system-ui,sans-serif;color:#0f172a;padding:18mm 16mm}
.rep header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:14px}
.rep .eyebrow{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--brand,#16a34a);font-weight:700;margin:0}
.rep h1{font-size:26px;margin:4px 0 2px;font-weight:800;letter-spacing:-.01em}
.rep .muted{color:#64748b;font-size:12px;margin:0}
.rep .logo{max-height:36px}
.rep .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0 22px}
.rep .kpi{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px}
.rep .kpi span{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#64748b;display:block}
.rep .kpi strong{font-size:18px;display:block;margin-top:6px;font-feature-settings:"tnum"}
.rep .kpi.accent{background:color-mix(in srgb,var(--brand,#16a34a) 10%,white);border-color:color-mix(in srgb,var(--brand,#16a34a) 35%,white)}
.rep .kpi.accent strong{color:var(--brand,#16a34a)}
.rep h2{font-size:13px;text-transform:uppercase;letter-spacing:.12em;color:#0f172a;margin:0 0 8px}
.rep table{width:100%;border-collapse:collapse;font-size:12px}
.rep th{text-align:left;padding:8px 6px;border-bottom:1.5px solid #0f172a;font-size:10px;text-transform:uppercase;letter-spacing:.08em}
.rep td{padding:8px 6px;border-bottom:1px solid #eef2f7}
.rep .r{text-align:right;font-feature-settings:"tnum"}
.rep footer{margin-top:30px;text-align:center;font-size:10px;color:#94a3b8;letter-spacing:.08em}
`,
};

/* ---------- LETTERS ---------- */

const WELCOME_PLAYFUL: DocPreset = {
  id: "welcome-playful",
  kind: "welcome_letter",
  name: "Warm Welcome Letter",
  tagline: "Friendly, generous serif — a real welcome, not a notice.",
  style: "playful",
  paper: "a4",
  accent: "#f97316",
  html: `
<div class="ltr" style="--brand: {{tenant.brand_color}}">
  <div class="art"></div>
  <img src="{{tenant.logo_url}}" class="logo"/>
  <p class="hi">Hi {{customer.full_name}},</p>
  <h1>Welcome to {{tenant.name}}.</h1>
  <p class="lead">
    We're thrilled to have you with us. Your member number is
    <strong>{{customer.member_code}}</strong>, and your <strong>{{membership.package_name}}</strong>
    is active until <strong>{{format membership.expires_at "MMM D, YYYY"}}</strong>.
  </p>
  <ul>
    <li>Bring this letter or your member code to check in.</li>
    <li>Need help? Call {{tenant.support_phone}} or write to {{tenant.support_email}}.</li>
    <li>Manage your visits any time — we'll keep your balance up to date.</li>
  </ul>
  <p class="sign">With warmth,<br/><strong>The {{tenant.name}} team</strong></p>
  <footer>{{tenant.address}} · {{tenant.city}} · {{tenant.support_phone}}</footer>
</div>`,
  css: `
.ltr{font-family:'Source Serif Pro',Georgia,serif;color:#1f2937;padding:22mm 22mm;position:relative;overflow:hidden}
.ltr .art{position:absolute;top:-80px;right:-80px;width:280px;height:280px;border-radius:50%;
  background:radial-gradient(circle at 30% 30%, var(--brand,#f97316), transparent 70%);opacity:.25}
.ltr .logo{max-height:38px;display:block;margin-bottom:30px;position:relative}
.ltr .hi{font-size:14px;color:#6b7280;margin:0;letter-spacing:.04em}
.ltr h1{font-size:36px;line-height:1.1;margin:4px 0 18px;font-weight:700;letter-spacing:-.02em}
.ltr .lead{font-size:15px;line-height:1.7;max-width:60ch}
.ltr ul{font-size:14px;line-height:1.8;padding-inline-start:18px;margin:14px 0 22px;color:#374151}
.ltr ul li{margin-bottom:4px}
.ltr .sign{font-size:14px;margin-top:30px;line-height:1.55}
.ltr footer{margin-top:50px;padding-top:14px;border-top:1px solid #e5e7eb;font-size:11px;color:#94a3b8;letter-spacing:.06em;text-align:center;font-family:'Inter',sans-serif}
`,
};

const OVERDUE_FIRM: DocPreset = {
  id: "overdue-firm",
  kind: "overdue_notice",
  name: "Polite & Firm Reminder",
  tagline: "Clear amber-accented overdue notice with a CTA.",
  style: "corporate",
  paper: "a4",
  accent: "#d97706",
  html: `
<div class="ov" style="--brand: {{tenant.brand_color}}">
  <header>
    <img src="{{tenant.logo_url}}" class="logo"/>
    <div class="badge">REMINDER</div>
  </header>
  <h1>A friendly reminder</h1>
  <p class="lead">Dear {{customer.full_name}},</p>
  <p>Our records show an outstanding balance on your account
     <strong>#{{customer.member_code}}</strong>. We'd love to keep your membership
     active without interruption.</p>

  <div class="callout">
    <div><label>Balance due</label><strong>{{money customer.balance}}</strong></div>
    <div><label>As of</label><strong>{{format now "MMM D, YYYY"}}</strong></div>
  </div>

  <p>You can settle this at the front desk, by transfer, or by calling
     <strong>{{tenant.support_phone}}</strong>. If you've already paid,
     please disregard this notice — and thank you.</p>

  <p class="sign">Warm regards,<br/><strong>{{tenant.name}}</strong></p>
</div>`,
  css: `
.ov{font-family:'Inter',system-ui,sans-serif;color:#1f2937;padding:22mm 22mm;line-height:1.65;font-size:13px}
.ov header{display:flex;justify-content:space-between;align-items:center;margin-bottom:30px}
.ov .logo{max-height:36px}
.ov .badge{background:var(--brand,#d97706);color:#fff;font-size:11px;letter-spacing:.2em;padding:6px 14px;border-radius:999px;font-weight:700}
.ov h1{font-size:28px;margin:0 0 16px;font-weight:700;letter-spacing:-.01em}
.ov .lead{font-size:14px;color:#374151}
.ov .callout{display:flex;gap:24px;background:color-mix(in srgb,var(--brand,#d97706) 10%,white);border:1px solid color-mix(in srgb,var(--brand,#d97706) 30%,white);border-radius:12px;padding:16px 20px;margin:18px 0}
.ov .callout label{display:block;font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:#6b7280;font-weight:600}
.ov .callout strong{font-size:18px;display:block;margin-top:4px;color:var(--brand,#d97706);font-feature-settings:"tnum"}
.ov .sign{margin-top:30px}
`,
};

export const DOC_PRESETS: DocPreset[] = [
  POS_MINIMAL,
  POS_LUXE,
  INVOICE_MODERN,
  INVOICE_CORPORATE,
  CARD_GRADIENT,
  CARD_TICKET,
  REPORT_DASHBOARD,
  WELCOME_PLAYFUL,
  OVERDUE_FIRM,
];

export const presetsByKind = (kind?: DocKind) =>
  kind ? DOC_PRESETS.filter((p) => p.kind === kind) : DOC_PRESETS;
