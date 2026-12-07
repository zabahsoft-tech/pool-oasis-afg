/** Convert a hex brand color to an HSL triple string ("h s% l%") for CSS variables. */
export function hexToHsl(hex: string | null | undefined): string | null {
  if (!hex) return null;
  const m = hex.trim().replace("#", "");
  const full = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  const r = parseInt(full.slice(0, 2), 16) / 255, g = parseInt(full.slice(2, 4), 16) / 255, b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** CSS variables that re-theme the site with the pool's brand color, keeping readable contrast. */
export function siteThemeVars(brand: string | null | undefined): Record<string, string> {
  const hsl = hexToHsl(brand);
  if (!hsl) return {};
  const [h, s, l] = hsl.split(" ").map((v) => parseFloat(v));
  const lightness = Math.min(Math.max(l, 32), 55);
  const primary = `hsl(${h} ${s}% ${lightness}%)`;
  return {
    "--primary": primary,
    "--ring": primary,
    "--primary-foreground": lightness > 50 ? `hsl(${h} 40% 10%)` : "hsl(0 0% 100%)",
    "--accent": `hsl(${h} ${Math.min(s, 70)}% 94%)`,
    "--accent-foreground": `hsl(${h} ${s}% 22%)`,
  };
}

export const USERNAME_RE = /^[a-z0-9][a-z0-9._]{2,29}$/;
export const RESERVED_USERNAMES = ["app","admin","api","auth","docs","me","welcome","super","www","help","support","login","signup","pool","settings"];
export function normalizeUsername(v: string) { return v.trim().replace(/^@+/, "").toLowerCase(); }
export function usernameError(v: string): "invalid" | "reserved" | null {
  const u = normalizeUsername(v);
  if (!USERNAME_RE.test(u)) return "invalid";
  if (RESERVED_USERNAMES.includes(u)) return "reserved";
  return null;
}
