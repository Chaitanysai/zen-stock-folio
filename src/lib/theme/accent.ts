/**
 * Accent presets (H-24), restored from the pre-release picker and remapped to
 * C2. An accent replaces only `--primary` (and its focus ring and foreground).
 * Profit, loss, warning and the categorical chart slots are never touched, so
 * an accent can never be read as a gain or a loss.
 *
 * Each preset carries one lightness per theme, chosen so the accent clears
 * 4.5:1 against every C2 surface (card, page, selected row) and its button
 * text clears 4.5:1 on the accent fill. `accent.test.ts` re-measures this.
 */

export type AccentTheme = "light" | "dark";
export type AccentId = "ember" | "teal" | "emerald" | "blue" | "violet" | "rose";

export interface AccentPreset {
  id: AccentId;
  label: string;
  h: number;
  s: number;
  /** Lightness (%) per theme. */
  l: Record<AccentTheme, number>;
}

export const ACCENT_STORAGE_KEY = "zf-accent";
export const DEFAULT_ACCENT: AccentId = "blue";

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: "ember", label: "Ember", h: 24, s: 86, l: { light: 37, dark: 48 } },
  { id: "teal", label: "Teal", h: 174, s: 72, l: { light: 27, dark: 40 } },
  { id: "emerald", label: "Emerald", h: 152, s: 62, l: { light: 29, dark: 40 } },
  // Steel blue is C2's own primary; it applies no override at all.
  { id: "blue", label: "Steel blue", h: 231, s: 69, l: { light: 49, dark: 74 } },
  { id: "violet", label: "Violet", h: 262, s: 68, l: { light: 57, dark: 68 } },
  { id: "rose", label: "Rose", h: 344, s: 74, l: { light: 46, dark: 62 } },
] as const;

/** Surfaces the accent must read against, per theme (C2 card, page, selected). */
export const ACCENT_SURFACES: Record<AccentTheme, readonly string[]> = {
  light: ["#ffffff", "#e8ecf4", "#f2f5fa"],
  dark: ["#0f1630", "#070b16", "#172042"],
};
/** C2 `--primary-foreground` per theme. */
export const ACCENT_FOREGROUND: Record<AccentTheme, string> = { light: "#ffffff", dark: "#071030" };
const FOREGROUND_HSL: Record<AccentTheme, string> = { light: "0 0% 100%", dark: "226.83 74.55% 10.78%" };

export const ACCENT_TOKENS = ["--primary", "--primary-foreground", "--ring"] as const;

export function findPreset(id: unknown): AccentPreset | null {
  return ACCENT_PRESETS.find((p) => p.id === id) ?? null;
}

export function readAccent(raw: string | null): AccentId {
  if (!raw) return DEFAULT_ACCENT;
  // Accept both the bare id and the pre-release JSON envelope (custom hex
  // values from that version are not supported and fall back to the default).
  const direct = findPreset(raw);
  if (direct) return direct.id;
  try {
    const parsed = JSON.parse(raw) as { id?: unknown };
    return findPreset(parsed?.id)?.id ?? DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

export function accentHex(preset: AccentPreset, theme: AccentTheme): string {
  const s = preset.s / 100;
  const l = preset.l[theme] / 100;
  const k = (n: number) => (n + preset.h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[0, 8, 4].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, "0")).join("")}`;
}

/** Inline token values for a preset, or `null` for the built-in default. */
export function accentTokens(id: AccentId, theme: AccentTheme): Record<(typeof ACCENT_TOKENS)[number], string> | null {
  if (id === DEFAULT_ACCENT) return null;
  const preset = findPreset(id);
  if (!preset) return null;
  const value = `${preset.h} ${preset.s}% ${preset.l[theme]}%`;
  return { "--primary": value, "--ring": value, "--primary-foreground": FOREGROUND_HSL[theme] };
}

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Apply a preset to the document root. `data-accent` lets canvas charts re-read colours. */
export function applyAccent(id: AccentId, root: HTMLElement = document.documentElement): void {
  const theme: AccentTheme = root.classList.contains("dark") ? "dark" : "light";
  const tokens = accentTokens(id, theme);
  for (const name of ACCENT_TOKENS) {
    if (tokens) root.style.setProperty(name, tokens[name]);
    else root.style.removeProperty(name);
  }
  if (tokens) root.dataset.accent = id;
  else root.removeAttribute("data-accent");
}
