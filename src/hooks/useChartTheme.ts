/**
 * Theme colours for canvas charts (lightweight-charts), which cannot read CSS
 * variables. Values are resolved from the design tokens on <html> into concrete
 * `rgb()` strings, and `useChartColors` re-reads them whenever the theme class
 * on <html> changes, whoever changes it (next-themes, the pre-paint script).
 *
 * Recharts needs none of this: its SVG fills use `hsl(var(--token))` directly.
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

const FALLBACK = {
  light: { profit: "156 70% 24%", loss: "356 70% 42%", muted: "28 8% 37%", grid: "24 14% 10% / .07", border: "36 14% 88%", brand: "16 88% 59%", ink: "24 14% 12%" },
  dark: { profit: "152 62% 56%", loss: "356 86% 68%", muted: "30 9% 66%", grid: "36 20% 100% / .07", border: "28 6% 19%", brand: "16 90% 62%", ink: "36 16% 84%" },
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
  const token = (name: string, fallback: string) =>
    resolve(`hsl(${styles.getPropertyValue(name).trim() || fallback})`, probe);
  const colors: ChartColors = {
    up: token("--profit", fb.profit),
    down: token("--loss", fb.loss),
    text: token("--muted-foreground", fb.muted),
    grid: token("--chart-grid", fb.grid),
    border: token("--border", fb.border),
    brand: token("--brand", fb.brand),
    ink: token("--chart-ink", fb.ink),
  };
  probe.remove();
  return colors;
}

/**
 * One resolved palette for the whole page.
 *
 * Every canvas chart reads the same seven tokens, so resolving them per chart
 * meant one hidden probe element and one MutationObserver per card — a theme
 * switch then re-read the computed style of the document once per chart. The
 * store resolves once, notifies once, and disconnects when the last chart
 * unmounts. The numeric contract is unchanged: a switch still repaints every
 * chart, it just costs one read instead of N.
 */
let cachedColors: ChartColors | null = null;
const listeners = new Set<() => void>();

const readOnce = (): ChartColors => {
  if (cachedColors === null) cachedColors = readChartColors();
  return cachedColors;
};

/**
 * The observer is attached at module load, not on first subscribe: the theme
 * class can change between a chart's render and its subscribe effect (the
 * provider resolves the saved theme on mount), and a missed change would leave
 * every canvas in the previous palette.
 */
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

export function candleThemeOptions(c: ChartColors) {
  return {
    upColor: c.up, downColor: c.down,
    borderUpColor: c.up, borderDownColor: c.down,
    wickUpColor: c.up, wickDownColor: c.down,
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
