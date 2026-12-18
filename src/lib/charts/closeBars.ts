import type { Candle } from "@/lib/market-data/types";

export interface CloseBar {
  time: number;
  value: number;
  up: boolean;
}

export interface VolumeBar {
  time: number;
  value: number | null;
  rawVolume: number | null;
  up: boolean;
}

export interface VolumeBarsResult {
  bars: VolumeBar[];
  rawByTime: Map<number, number | null>;
  hasAnyValidVolume: boolean;
  hasPositiveVolume: boolean;
  hasMissingVolume: boolean;
  outlierCap: number | null;
}

const OUTLIER_MIN_POSITIVE_BARS = 5;
const OUTLIER_P75_MULTIPLIER = 3;

export function buildCloseBars(candles: Candle[]): CloseBar[] {
  return candles.map((candle, index) => ({
    time: candle.time,
    value: candle.close,
    up: index === 0 ? candle.close >= candle.open : candle.close >= candles[index - 1].close,
  }));
}

export function closeBarBase(candles: Candle[]): number {
  if (candles.length === 0) return 0;
  return Math.round(Math.min(...candles.map((c) => c.close)) * 0.98 * 100) / 100;
}

function validVolume(raw: number | null | undefined): number | null {
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : null;
}

/**
 * Derive volume-histogram points from real candle volume observations.
 *
 * - Missing or invalid volumes remain `null` (plotted as whitespace, never fabricated).
 * - Zero volume stays at `0`.
 * - Normal sessions keep unmodified linear `candle.volume`; when an extreme spike
 *   (`>= 5` positive sessions and `max > 3 * p75`) would crush ordinary bars into
 *   sub-pixel slivers, only values above `cap = 3 * p75` are compressed monotonically
 *   into `(cap, 1.25 * cap)` so rank order stays strict and lower-volume bars remain readable.
 */
export function buildVolumeBars(candles: Candle[]): VolumeBarsResult {
  const rawByTime = new Map<number, number | null>();
  const positives: number[] = [];
  let hasAnyValidVolume = false;
  let hasPositiveVolume = false;
  let hasMissingVolume = false;

  const normalized = candles.map((candle, index) => {
    const rawVolume = validVolume(candle.volume);
    rawByTime.set(candle.time, rawVolume);
    if (rawVolume === null) {
      hasMissingVolume = true;
    } else {
      hasAnyValidVolume = true;
      if (rawVolume > 0) {
        hasPositiveVolume = true;
        positives.push(rawVolume);
      }
    }
    const up = index === 0 ? candle.close >= candle.open : candle.close >= candles[index - 1].close;
    return { time: candle.time, rawVolume, up };
  });

  let outlierCap: number | null = null;
  if (positives.length >= OUTLIER_MIN_POSITIVE_BARS) {
    const sorted = [...positives].sort((a, b) => a - b);
    const p75 = sorted[Math.floor((sorted.length - 1) * 0.75)];
    const maxVol = sorted[sorted.length - 1];
    if (p75 > 0 && maxVol > p75 * OUTLIER_P75_MULTIPLIER) {
      outlierCap = p75 * OUTLIER_P75_MULTIPLIER;
    }
  }

  const bars: VolumeBar[] = normalized.map(({ time, rawVolume, up }) => {
    if (rawVolume === null) {
      return { time, value: null, rawVolume: null, up };
    }
    if (rawVolume === 0 || outlierCap === null || rawVolume <= outlierCap) {
      return { time, value: rawVolume, rawVolume, up };
    }
    // Strictly increasing asymptotic compression into (cap, 1.25 * cap).
    const compressed = outlierCap * (1 + 0.25 * (1 - outlierCap / rawVolume));
    return { time, value: compressed, rawVolume, up };
  });

  return {
    bars,
    rawByTime,
    hasAnyValidVolume,
    hasPositiveVolume,
    hasMissingVolume,
    outlierCap,
  };
}

/** Unit-agnostic compact share/unit count formatting for volume tooltips. */
export function formatVolume(volume: number | null): string {
  if (typeof volume !== "number" || !Number.isFinite(volume) || volume < 0) return "—";
  if (volume === 0) return "0";
  if (volume >= 1e9) return `${(volume / 1e9).toFixed(2)}B`;
  if (volume >= 1e6) return `${(volume / 1e6).toFixed(2)}M`;
  if (volume >= 1e3) return `${(volume / 1e3).toFixed(1)}K`;
  return Math.round(volume).toString();
}
