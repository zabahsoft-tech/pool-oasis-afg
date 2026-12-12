export function toCsv<T extends Record<string, any>>(
  rows: T[],
  headers: { key: keyof T | string; label: string }[],
): string {
  const escape = (val: any): string => {
    if (val === null || val === undefined) return "";
    const raw = typeof val === "object" ? JSON.stringify(val) : String(val);
    // Keep real numeric cells numeric; never execute user-written text formulas.
    const s = typeof val !== "number" && /^[\s\uFEFF]*[=+\-@\t\r\n]/.test(raw) ? `'${raw}` : raw;
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const head = headers.map((h) => escape(h.label)).join(",");
  const body = rows
    .map((r) => headers.map((h) => escape((r as any)[h.key as string])).join(","))
    .join("\n");
  return head + "\n" + body;
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
