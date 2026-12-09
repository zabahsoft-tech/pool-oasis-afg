/**
 * Mini-Handlebars renderer for the Branding Document Kit.
 *
 * Supports:
 *   {{path.to.var}}                 — interpolation
 *   {{#each items}} ... {{/each}}   — iteration (use `{{this}}` or `{{this.field}}` inside)
 *   {{#if cond}} ... {{/if}}        — conditional
 *   {{format date "YYYY-MM-DD HH:mm"}} — date formatting
 *   {{money amount}}                — money formatting (treats numbers as integer minor units / whole units)
 *
 * Intentionally NOT Turing-complete: safe to render user-supplied templates.
 */

import { appDate, appDatePattern, accountingPeriodLabel } from '@/lib/dates/calendar';
type Ctx = Record<string, any>;

function getPath(ctx: Ctx, path: string): unknown {
  if (path === "this") return ctx;
  if (path.startsWith("this.")) path = path.slice(5);
  return path.split(".").reduce<any>((a, k) => (a == null ? a : a[k]), ctx);
}

function formatDate(value: unknown, fmt: string): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return appDatePattern(value instanceof Date ? value : String(value), fmt);
}

function formatMoney(value: unknown): string {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "";
  return n.toLocaleString();
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function renderHelper(expr: string, ctx: Ctx): string {
  // expr like:  format now "YYYY-MM-DD"   or   money sale.total
  const parts = expr.match(/^(\w+)\s+(.+)$/);
  if (!parts) return "";
  const [, name, rest] = parts;
  const stringArg = rest.match(/"([^"]*)"$/);
  const path = stringArg ? rest.slice(0, stringArg.index).trim() : rest.trim();
  const value = getPath(ctx, path);
  if (name === "format") return escapeHtml(formatDate(value, stringArg?.[1] ?? "YYYY-MM-DD"));
  if (name === "money")  return escapeHtml(formatMoney(value));
  return "";
}

export function renderTemplate(template: string, data: Ctx): string {
  if (!template) return "";

  // 1) {{#each path}} ... {{/each}}
  let out = template.replace(/\{\{#each ([\w.]+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (_, path, body) => {
    const arr = getPath(data, path);
    if (!Array.isArray(arr)) return "";
    return arr.map((item) => renderTemplate(body, { ...data, this: item, ...(item && typeof item === "object" ? item : {}) })).join("");
  });

  // 2) {{#if path}} ... {{/if}}
  out = out.replace(/\{\{#if ([\w.]+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, path, body) => {
    const v = getPath(data, path);
    return v ? renderTemplate(body, data) : "";
  });

  // 3) Helpers and interpolation
  out = out.replace(/\{\{([^}]+)\}\}/g, (_, raw) => {
    const expr = String(raw).trim();
    if (/\s/.test(expr)) return renderHelper(expr, data);
    if (expr === 'period.label' && data.period?.year && data.period?.month) return escapeHtml(accountingPeriodLabel(Number(data.period.year), Number(data.period.month)));
    const v = getPath(data, expr);
    if (v == null) return "";
    if (v instanceof Date || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(?:$|T| )/.test(v) && /(?:^now$|_at$|_on$|_time$|date$)/.test(expr))) return escapeHtml(appDate(v));
    return escapeHtml(String(v));
  });

  return out;
}

/**
 * Open a print-ready browser window with the rendered HTML + CSS,
 * sized for the given paper format, and trigger the print dialog.
 */
export function printDocument(opts: {
  html: string;
  css: string;
  paper: "a4" | "letter" | "receipt80" | "receipt58" | "card";
  data: Ctx;
  title?: string;
  dir?: "ltr" | "rtl";
}) {
  const sizeCss: Record<string, string> = {
    a4: "@page{size:A4;margin:0}",
    letter: "@page{size:letter;margin:0}",
    receipt80: "@page{size:80mm auto;margin:4mm}",
    receipt58: "@page{size:58mm auto;margin:3mm}",
    card: "@page{size:85.6mm 53.98mm;margin:0}",
  };
  const body = renderTemplate(opts.html, opts.data);
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) return;
  win.document.write(`<!doctype html><html dir="${opts.dir ?? "ltr"}"><head><meta charset="utf-8"><title>${escapeHtml(opts.title ?? "Document")}</title><style>${sizeCss[opts.paper] ?? ""}body{margin:0}${opts.css}</style></head><body>${body}<script>window.onload=()=>{setTimeout(()=>{window.print();},150)}</script></body></html>`);
  win.document.close();
}
