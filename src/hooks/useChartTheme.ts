/**
 * Theme colours for canvas charts (lightweight-charts), which cannot read CSS
 * variables. Values are resolved from the C2 tokens on <html> into concrete
 * `rgb()` strings, and `useChartColors` re-reads them whenever the theme class
 * or accent on <html> changes.
 *
 * Recharts needs none of this: its SVG fills use `hsl(var(--token))` directly.
 * Restored from the pre-release lineage (`6b4b834`) and remapped to C2 tokens.
 */

import { useSyncExternalStore } from "react";
import type { ChartOptions, DeepPartial } from "lightweight-charts";

export interface ChartColors {
  up: string;
  down: string;
  text: string;
  grid: string;
  border: string;
  brand: string;
  ink: string;
}

/** C2 values, used only when a token is missing (jsdom, very early paint). */
const FALLBACK = {
  light: { profit: "162.931 93.548% 24.314%", loss: "345.349 82.692% 40.784%", muted: "220 20.45% 34.51%", border: "217.5 36.36% 91.37%", brand: "231.33 68.92% 49.22%", ink: "221.74 43.4% 10.39%" },
  dark: { profit: "156.198 71.598% 66.863%", loss: "352.584 95.699% 81.765%", muted: "222.44 31.3% 74.31%", border: "224 37.19% 23.73%", brand: "229.47 100% 74.31%", ink: "222.86 70% 96.08%" },
} as const;

function resolve(value: string, probe: HTMLElement): string {
  probe.style.color = "";
  probe.style.color = value;
  const resolved = getComputedStyle(probe).color;
  return resolved || value;
}

export function readChartColors(): ChartColors {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const fb = root.classList.contains("dark") ? FALLBACK.dark : FALLBACK.light;
  const probe = document.createElement("span");
  probe.style.display = "none";
  root.appendChild(probe);
  const channels = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  const token = (name: string, fallback: string, alpha = "") =>
    resolve(`hsl(${channels(name, fallback)}${alpha})`, probe);
  const colors: ChartColors = {
    up: token("--profit", fb.profit),
    down: token("--loss", fb.loss),
    text: token("--muted-foreground", fb.muted),
    grid: token("--border", fb.border, " / .7"),
    border: token("--border", fb.border),
    brand: token("--primary", fb.brand),
    ink: token("--foreground", fb.ink),
  };
  probe.remove();
  return colors;
}

/**
 * One resolved palette for the whole page: resolved once, re-read once per
 * theme or accent change, shared by every canvas chart.
 */
let cachedColors: ChartColors | null = null;
const listeners = new Set<() => void>();

const readOnce = (): ChartColors => {
  if (cachedColors === null) cachedColors = readChartColors();
  return cachedColors;
};

if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
  const observer = new MutationObserver(() => {
    const next = readChartColors();
    if (cachedColors && JSON.stringify(next) === JSON.stringify(cachedColors)) return;
    cachedColors = next;
    for (const notify of listeners) notify();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-accent"] });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useChartColors(): ChartColors {
  return useSyncExternalStore(subscribe, readOnce, readOnce);
}

/** Chart-level options that depend on the theme. Background stays transparent. */
export function chartThemeOptions(c: ChartColors): DeepPartial<ChartOptions> {
  return {
    layout: { textColor: c.text, fontSize: 12 },
    grid: { vertLines: { color: c.grid }, horzLines: { color: c.grid } },
    rightPriceScale: { borderColor: c.border },
    timeScale: { borderColor: c.border },
  };
}

/** Return an `rgba(...)` string from a resolved `rgb(...)` / hex chart token color. */
export function chartColorWithAlpha(color: string, alpha: number): string {
  const clamped = Math.max(0, Math.min(1, alpha));
  const rgbMatch = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${clamped})`;
  }
  const hex = color.replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${clamped})`;
  }
  return color;
}
