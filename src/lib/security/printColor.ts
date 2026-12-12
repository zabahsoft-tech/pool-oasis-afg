/** A brand value enters a style element, not a React text node. */
export function safePrintColor(value: unknown, fallback = "#0f172a"): string {
  return typeof value === "string" && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?(?:[0-9a-f]{2})?$/i.test(value.trim())
    ? value.trim()
    : fallback;
}