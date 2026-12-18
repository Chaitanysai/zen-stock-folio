import { describe, expect, it } from "vitest";
import { buildCloseBars, buildVolumeBars, closeBarBase, formatVolume } from "./closeBars";
import type { Candle } from "@/lib/market-data/types";

const candles: Candle[] = [
  { time: 100, open: 10, high: 12, low: 9, close: 10, volume: null },
  { time: 200, open: 10, high: 14, low: 10, close: 13, volume: null },
  { time: 300, open: 13, high: 13, low: 8, close: 9, volume: null },
];

describe("close bars", () => {
  it("uses close values in chronological order", () => {
    expect(buildCloseBars(candles)).toEqual([
      { time: 100, value: 10, up: true },
      { time: 200, value: 13, up: true },
      { time: 300, value: 9, up: false },
    ]);
  });

  it("never uses volume and pads the baseline below the minimum close", () => {
    expect(closeBarBase(candles)).toBe(8.82);
    expect(closeBarBase([])).toBe(0);
  });
});

describe("volume bars", () => {
  it("preserves linear proportions and price direction for ordinary volumes", () => {
    const sample: Candle[] = [
      { time: 100, open: 100, high: 102, low: 99, close: 101, volume: 100_000 },
      { time: 200, open: 101, high: 106, low: 100, close: 105, volume: 250_000 },
      { time: 300, open: 105, high: 105, low: 101, close: 102, volume: 400_000 },
    ];
    const result = buildVolumeBars(sample);
    expect(result.hasAnyValidVolume).toBe(true);
    expect(result.hasPositiveVolume).toBe(true);
    expect(result.hasMissingVolume).toBe(false);
    expect(result.outlierCap).toBeNull();
    expect(result.bars).toEqual([
      { time: 100, value: 100_000, rawVolume: 100_000, up: true },
      { time: 200, value: 250_000, rawVolume: 250_000, up: true },
      { time: 300, value: 400_000, rawVolume: 400_000, up: false },
    ]);
    expect(result.rawByTime.get(300)).toBe(400_000);
  });

  it("keeps zero as a real baseline value and omits missing/invalid volumes without fabricating", () => {
    const sample: Candle[] = [
      { time: 100, open: 100, high: 102, low: 99, close: 101, volume: 0 },
      { time: 200, open: 101, high: 103, low: 100, close: 102, volume: null },
      { time: 300, open: 102, high: 104, low: 101, close: 100, volume: Number.NaN },
      { time: 400, open: 100, high: 101, low: 98, close: 99, volume: -500 },
      { time: 500, open: 99, high: 105, low: 99, close: 104, volume: 300_000 },
    ];
    const result = buildVolumeBars(sample);
    expect(result.hasAnyValidVolume).toBe(true);
    expect(result.hasPositiveVolume).toBe(true);
    expect(result.hasMissingVolume).toBe(true);
    expect(result.bars.map((b) => ({ time: b.time, value: b.value, rawVolume: b.rawVolume }))).toEqual([
      { time: 100, value: 0, rawVolume: 0 },
      { time: 200, value: null, rawVolume: null },
      { time: 300, value: null, rawVolume: null },
      { time: 400, value: null, rawVolume: null },
      { time: 500, value: 300_000, rawVolume: 300_000 },
    ]);
    expect(result.rawByTime.get(100)).toBe(0);
    expect(result.rawByTime.get(200)).toBeNull();
  });

  it("distinguishes all-missing from all-zero volumes", () => {
    const missingRes = buildVolumeBars(candles);
    expect(missingRes.hasAnyValidVolume).toBe(false);
    expect(missingRes.hasPositiveVolume).toBe(false);
    expect(missingRes.hasMissingVolume).toBe(true);

    const zeroCandles: Candle[] = candles.map((c) => ({ ...c, volume: 0 }));
    const zeroRes = buildVolumeBars(zeroCandles);
    expect(zeroRes.hasAnyValidVolume).toBe(true);
    expect(zeroRes.hasPositiveVolume).toBe(false);
    expect(zeroRes.hasMissingVolume).toBe(false);
  });

  it("compresses extreme outliers monotonically while keeping lower-volume sessions readable", () => {
    const sample: Candle[] = [
      { time: 100, open: 10, high: 11, low: 9, close: 10, volume: 100_000 },
      { time: 200, open: 10, high: 12, low: 10, close: 11, volume: 200_000 },
      { time: 300, open: 11, high: 12, low: 10, close: 12, volume: 300_000 },
      { time: 400, open: 12, high: 13, low: 11, close: 12.5, volume: 400_000 },
      { time: 500, open: 12.5, high: 13, low: 12, close: 12.8, volume: 500_000 },
      { time: 600, open: 12.8, high: 14, low: 12, close: 13.5, volume: 50_000_000 },
      { time: 700, open: 13.5, high: 15, low: 13, close: 14.5, volume: 200_000_000 },
    ];
    const result = buildVolumeBars(sample);
    expect(result.outlierCap).not.toBeNull();
    const cap = result.outlierCap!;
    const values = result.bars.map((b) => b.value!);
    // Ordinary bars remain completely linear and unmodified.
    expect(values.slice(0, 5)).toEqual([100_000, 200_000, 300_000, 400_000, 500_000]);
    // Extreme spikes preserve strict monotonicity above ordinary sessions and stay bounded within 1.25 * cap.
    expect(values[5]).toBeGreaterThan(cap);
    expect(values[6]).toBeGreaterThan(values[5]);
    expect(values[6]).toBeLessThan(cap * 1.25);
    // Low-volume session (100k) remains >= 4% of max plotted bar height instead of < 0.05%.
    expect(values[0] / values[6]).toBeGreaterThan(0.04);
    // Raw volumes in lookup remain exact unmodified values.
    expect(result.rawByTime.get(700)).toBe(200_000_000);
  });

  it("formats volumes cleanly without currency symbols", () => {
    expect(formatVolume(null)).toBe("—");
    expect(formatVolume(Number.NaN)).toBe("—");
    expect(formatVolume(-1)).toBe("—");
    expect(formatVolume(0)).toBe("0");
    expect(formatVolume(850)).toBe("850");
    expect(formatVolume(12_500)).toBe("12.5K");
    expect(formatVolume(1_280_000)).toBe("1.28M");
    expect(formatVolume(2_500_000_000)).toBe("2.50B");
  });
});
