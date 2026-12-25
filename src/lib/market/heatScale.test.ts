import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { DayChange, DayState } from "./calendarReturns";
import {
  HEAT_MIN_BOUND,
  HEAT_MIN_STEP_PERCENT,
  HEAT_STEPS,
  buildHeatScale,
  heatStepKey,
  stepForDay,
} from "./heatScale";

/** A day carrying a change, for scale tests. */
const day = (percent: number, state: DayState = percent > 0 ? "positive" : "negative"): DayChange => ({
  date: "2026-11-04",
  state,
  percent,
  points: percent,
  close: 100,
  baselineDate: "2026-11-03",
  baselineClose: 100,
  direction: percent > 0 ? "positive" : percent < 0 ? "negative" : "neutral",
  holidayName: null,
  coverage: "verified",
});

/** A day in a state that carries no change at all. */
const emptyDay = (state: DayState): DayChange => ({
  date: "2026-11-04",
  state,
  percent: null,
  points: null,
  close: null,
  baselineDate: null,
  baselineClose: null,
  direction: null,
  holidayName: state === "holiday" ? "Diwali" : null,
  coverage: state === "holiday" ? "verified" : "missing",
});

describe("buildHeatScale", () => {
  it("bounds the scale at the 90th percentile of the month's own magnitudes", () => {
    // Ten magnitudes 0.1 … 1.0. The interpolated 90th percentile sits at
    // position 0.9 × 9 = 8.1, i.e. 0.9 + 0.1 × (1.0 − 0.9) = 0.91.
    const days = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map((p) => day(p));
    expect(buildHeatScale(days).bound).toBe(0.91);
  });

  it("clamps the bound so a month's single outlier cannot stretch the axis", () => {
    // Nineteen ordinary days and one −9% crash. Without the percentile the
    // bound would be 9 and every ordinary day would collapse to the inner step.
    const ordinary = Array.from({ length: 19 }, (_, i) => day((i % 2 === 0 ? 1 : -1) * 0.4));
    const scale = buildHeatScale([...ordinary, day(-9)]);

    expect(scale.bound).toBeLessThan(1);
    // The ordinary ±0.4 days are still unmistakably above neutral.
    expect(scale.stepFor(0.4)).not.toBe(0);
    // …and the crash still earns the strongest step.
    expect(scale.stepFor(-9)).toBe(-2);
  });

  it("keeps the bound off zero for a quiet month", () => {
    const quiet = Array.from({ length: 20 }, () => day(0.08));
    // The percentile of twenty identical magnitudes is that magnitude, so the
    // floor is what keeps the bound off zero and the legend legible.
    expect(buildHeatScale(quiet).bound).toBe(HEAT_MIN_BOUND);
  });

  it("does not paint a genuinely quiet month as directional", () => {
    // Twenty 0.01% sessions: real numbers, but noise, not a signal. The bound
    // alone cannot suppress them — the inner step's edge is bound/2 — so the
    // step floor is what keeps this month flat.
    const quiet = Array.from({ length: 20 }, () => day(0.01));
    const scale = buildHeatScale(quiet);
    expect(scale.stepFor(0.01)).toBe(0);
    expect(scale.stepFor(-0.01)).toBe(0);
    // A move that is genuinely worth colouring still colours.
    expect(scale.stepFor(0.4)).not.toBe(0);
  });

  it("falls back to the floor when there is nothing to measure", () => {
    expect(buildHeatScale([]).bound).toBe(HEAT_MIN_BOUND);
    expect(buildHeatScale([emptyDay("holiday"), emptyDay("weekend")]).bound).toBe(HEAT_MIN_BOUND);
  });

  it("ignores non-trading and no-data states when measuring the month", () => {
    const withQuietHolidays = buildHeatScale([day(1.5), day(-1.5), emptyDay("holiday"), emptyDay("unavailable")]);
    const withoutThem = buildHeatScale([day(1.5), day(-1.5)]);
    expect(withQuietHolidays.bound).toBe(withoutThem.bound);
  });

  /* ── 8.2: a larger move maps to a stronger step ─────────────────────────── */

  it("maps a larger move to a stronger step, monotonically per sign", () => {
    const scale = buildHeatScale([0.1, 0.5, 1, 2, 3].map((p) => day(p)));

    expect(scale.stepFor(2.9)).toBe(2);
    expect(scale.stepFor(1.4)).toBe(2);
    expect(scale.stepFor(0.9)).toBe(1);
    expect(scale.stepFor(0.4)).toBe(1);
    expect(scale.stepFor(0)).toBe(0);

    expect(scale.stepFor(-2.9)).toBe(-2);
    expect(scale.stepFor(-0.9)).toBe(-1);
    expect(scale.stepFor(-0)).toBe(0);

    // Magnitude never decreases as the move grows, on either side.
    for (const sign of [1, -1]) {
      let previous = 0;
      for (const magnitude of [0, 0.05, 0.2, 0.5, 1, 1.5, 2, 3, 8, 40]) {
        const step = Math.abs(scale.stepFor(sign * magnitude));
        expect(step, `sign ${sign}, magnitude ${magnitude}`).toBeGreaterThanOrEqual(previous);
        previous = step;
      }
    }
  });

  /* ── 8.2: an outsized session leaves smaller moves distinguishable ──────── */

  it("leaves smaller moves distinguishable from neutral despite one outsized session", () => {
    // A realistic volatile month: one −5.5% day, the rest small but real.
    const month = [
      day(-5.5),
      day(0.32), day(-0.28), day(0.41), day(-0.36),
      day(0.44), day(-0.31), day(0.38), day(-0.4), day(0.35),
    ];
    const scale = buildHeatScale(month);

    for (const percent of [0.32, -0.28, 0.41, -0.36, 0.44, -0.31, 0.38, -0.4, 0.35]) {
      const step = scale.stepFor(percent);
      expect(step, `${percent}% should not read as neutral`).not.toBe(0);
      expect(step).toBe(percent > 0 ? 1 : -1);
    }
    // The outlier is the only cell at full strength.
    expect(scale.stepFor(-5.5)).toBe(-2);
  });

  it("puts a move exactly at the mid-bound onto the stronger step", () => {
    const scale = buildHeatScale([0.1, 1.0].map((p) => day(p)));
    const mid = scale.bound / 2;
    expect(scale.stepFor(mid)).toBe(2);
    expect(scale.stepFor(mid - 0.0001)).toBe(1);
  });

  it("rounds sub-epsilon noise to neutral on both sides", () => {
    const scale = buildHeatScale([0.5, 1, 1.5].map((p) => day(p)));
    expect(scale.stepFor(0.004)).toBe(0);
    expect(scale.stepFor(-0.004)).toBe(0);
    // A move above the epsilon but still below the meaningful floor stays flat
    // — the epsilon is the arithmetic guard, the floor is the semantic one.
    expect(scale.stepFor(0.01)).toBe(0);
    expect(scale.stepFor(-0.01)).toBe(0);
    expect(scale.stepFor(HEAT_MIN_STEP_PERCENT)).toBe(1);
    expect(scale.stepFor(-HEAT_MIN_STEP_PERCENT)).toBe(-1);
  });

  it("treats a non-finite change as neutral rather than throwing", () => {
    const scale = buildHeatScale([day(1)]);
    expect(scale.stepFor(Number.NaN)).toBe(0);
    expect(scale.stepFor(Number.POSITIVE_INFINITY)).toBe(0);
  });

  /* ── 8.2: equal magnitude, opposite sign, never the same hue ───────────── */

  it("never maps equal-magnitude opposite signs to the same step or class", () => {
    const scale = buildHeatScale([0.2, 0.6, 1.1, 1.7, 2.4].map((p) => day(p)));

    for (const magnitude of [0.2, 0.3, 0.9, 1.5, 2.2, 4, 12]) {
      const up = scale.stepFor(magnitude);
      const down = scale.stepFor(-magnitude);
      expect(up, `+${magnitude}`).toBeGreaterThan(0);
      expect(down, `-${magnitude}`).toBeLessThan(0);
      expect(heatStepKey(up)).not.toBe(heatStepKey(down));
    }

    // And the neutral pair collapses to one neutral key on purpose.
    expect(heatStepKey(scale.stepFor(0))).toBe("flat");
  });

  it("names every step distinctly", () => {
    const keys = HEAT_STEPS.map(heatStepKey);
    expect(keys).toEqual(["neg-2", "neg-1", "flat", "pos-1", "pos-2"]);
    expect(new Set(keys).size).toBe(HEAT_STEPS.length);
  });

  it("reports step thresholds that rise with the step", () => {
    const scale = buildHeatScale([0.3, 0.9, 1.8].map((p) => day(p)));
    expect(scale.thresholdFor(0)).toBe(0);
    expect(scale.thresholdFor(1)).toBeLessThan(scale.thresholdFor(2));
    expect(scale.thresholdFor(2)).toBe(scale.bound);
  });
});

describe("stepForDay", () => {
  it("gives a step to a classified trading day", () => {
    const scale = buildHeatScale([day(1), day(-1), day(0.5)]);
    expect(stepForDay(day(1), scale)).toBe(2);
    expect(stepForDay(day(-1), scale)).toBe(-2);
  });

  it("gives no step to weekend, holiday, unavailable, pending or future", () => {
    const scale = buildHeatScale([day(1), day(-1)]);
    for (const state of ["weekend", "holiday", "unavailable", "pending", "future"] as const) {
      expect(stepForDay(emptyDay(state), scale), state).toBeNull();
    }
  });

  it("gives no step to a future date even when it carries a close", () => {
    // The provider can hand back a value for a session the exchange has not
    // reached. Whatever it says, that date has performed nothing yet, so it
    // must never receive a performance colour.
    const futureWithPrice: DayChange = { ...emptyDay("future"), close: 23456.7, percent: 4.2 };
    const scale = buildHeatScale([day(2), day(-2)]);
    expect(stepForDay(futureWithPrice, scale)).toBeNull();
  });

  it("gives no step to a day whose percent is missing", () => {
    const scale = buildHeatScale([day(1)]);
    const anomalous: DayChange = { ...day(1), percent: null };
    expect(stepForDay(anomalous, scale)).toBeNull();
  });

  it("keeps a holiday with an incidental price a holiday, never a session", () => {
    // The classifier can carry a close for a non-trading date; the intensity
    // must still refuse to treat it as a result.
    const holidayWithPrice: DayChange = { ...emptyDay("holiday"), close: 23456.7 };
    const scale = buildHeatScale([day(2), day(-2)]);
    expect(stepForDay(holidayWithPrice, scale)).toBeNull();
    expect(holidayWithPrice.close).toBe(23456.7);
  });
});

/**
 * The colour system: red → neutral → green, and nothing else.
 *
 * These assertions read the real stylesheet rather than a copy of the palette,
 * because a ramp the test knows about but the dashboard does not define is
 * exactly the drift this suite exists to catch. The rules come from the brief:
 * no blue, amber, orange, yellow or purple may stand for a market direction;
 * the two arms must be symmetric in visual weight; and an unpainted day must
 * never inherit a performance colour.
 */
describe("heat ramp colour system", () => {
  const STYLESHEET = readFileSync(resolve(__dirname, "../../styles/market-calendar.css"), "utf8");

  /** The `.zf-mc` custom-property block for a theme, as a name → value map. */
  const rampOf = (selector: string): Record<string, string> => {
    const body = new RegExp(`\\${selector}\\s*\\{([^}]*)\\}`, "s").exec(STYLESHEET)?.[1];
    expect(body, `${selector} block missing from market-calendar.css`).toBeTruthy();
    const props: Record<string, string> = {};
    for (const match of body!.matchAll(/(--mc-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
      props[match[1]] = match[2].trim();
    }
    return props;
  };

  /** Hue in degrees, from an `hsl(...)` value. Throws on a non-hsl colour. */
  const hueOf = (value: string): number => {
    const match = /hsl\(\s*([\d.]+)/.exec(value);
    expect(match, `${value} is not an hsl() colour`).toBeTruthy();
    return Number(match![1]);
  };

  /** Alpha from an `hsl(... / .n)` value, or 1 when unstated. */
  const alphaOf = (value: string): number => {
    const explicit = /\/\s*([\d.]+)\s*\)/.exec(value);
    return explicit ? Number(explicit[1]) : 1;
  };

  const DARK = ".dark .zf-mc";
  const LIGHT = ".zf-mc";

  it("paints gains into the green half of the circle and losses into the red half", () => {
    for (const theme of [LIGHT, DARK]) {
      const ramp = rampOf(theme);
      for (const arm of ["--mc-up-1", "--mc-up-2"] as const) {
        expect(hueOf(ramp[arm]), `${theme} ${arm}`).toBeGreaterThan(90);
        expect(hueOf(ramp[arm]), `${theme} ${arm}`).toBeLessThan(180);
      }
      for (const arm of ["--mc-down-1", "--mc-down-2"] as const) {
        const hue = hueOf(ramp[arm]);
        // Red wraps the origin, so accept either side of 0°/360°.
        expect(hue < 20 || hue > 340, `${theme} ${arm} hue ${hue}`).toBe(true);
      }
    }
  });

  it("never uses blue, amber, orange, yellow or purple for a direction", () => {
    // The forbidden band: amber/orange/yellow (~25–70), purple/magenta
    // (~270–330) and blue/indigo (~200–260). Tested per theme, on every
    // direction-bearing token, including the text colours.
    const forbidden = (hue: number): boolean =>
      (hue >= 20 && hue <= 90) || (hue >= 190 && hue <= 330);

    for (const theme of [LIGHT, DARK]) {
      const ramp = rampOf(theme);
      for (const arm of ["--mc-up-1", "--mc-up-2", "--mc-down-1", "--mc-down-2"] as const) {
        expect(forbidden(hueOf(ramp[arm])), `${theme} ${arm} = ${ramp[arm]}`).toBe(false);
      }
    }
    // Text inks are the theme's own gain/loss tokens (contrast-checked in
    // index.css), never the accent, so a preset cannot recolour a direction.
    const light = rampOf(LIGHT);
    expect(light["--mc-up-tx"]).toBe("var(--green)");
    expect(light["--mc-down-tx"]).toBe("var(--red)");
    expect(rampOf(DARK)["--mc-up-tx"]).toBeUndefined();
    expect(rampOf(DARK)["--mc-down-tx"]).toBeUndefined();
  });

  it("builds both arms from the same lightness and saturation, so they read symmetrically", () => {
    // Equal visual weight for an equal-sized gain and loss is a requirement,
    // not a nicety. Same S and L with the hue flipped is how that is achieved;
    // a ramp where one arm is visually louder would misrepresent magnitude.
    const shape = (value: string): string => {
      const match = /hsl\(\s*[\d.]+\s+([\d.]+%)\s+([\d.]+%)/.exec(value);
      expect(match, `${value} is not hsl(H S% L%)`).toBeTruthy();
      return `${match![1]} ${match![2]}`;
    };

    for (const theme of [LIGHT, DARK]) {
      const ramp = rampOf(theme);
      expect(shape(ramp["--mc-up-1"]), theme).toBe(shape(ramp["--mc-down-1"]));
      expect(shape(ramp["--mc-up-2"]), theme).toBe(shape(ramp["--mc-down-2"]));
      // And the opacity per step matches too, so neither arm dominates.
      expect(alphaOf(ramp["--mc-up-1"])).toBe(alphaOf(ramp["--mc-down-1"]));
      expect(alphaOf(ramp["--mc-up-2"])).toBe(alphaOf(ramp["--mc-down-2"]));
    }
  });

  it("increases intensity from step 1 to step 2 on both arms", () => {
    for (const theme of [LIGHT, DARK]) {
      const ramp = rampOf(theme);
      expect(alphaOf(ramp["--mc-up-2"]), theme).toBeGreaterThan(alphaOf(ramp["--mc-up-1"]));
      expect(alphaOf(ramp["--mc-down-2"]), theme).toBeGreaterThan(alphaOf(ramp["--mc-down-1"]));
    }
  });

  it("gives unchanged a neutral fill carrying no hue at all", () => {
    // Neutral means zero saturation. Any saturated hue here would put the
    // "unchanged" swatch on the same ramp as a gain or a loss, which is
    // precisely the confusion the brief forbids.
    const saturationOf = (value: string): number => {
      const match = /hsl\(\s*[\d.]+\s+([\d.]+)%\s+[\d.]+%/;
      const explicit = match.exec(value);
      if (explicit) return Number(explicit[1]);
      return 0; // a token reference (e.g. var(--bg-surface)) is neutral by design
    };

    for (const theme of [LIGHT, DARK]) {
      const flat = rampOf(theme)["--mc-flat"];
      expect(saturationOf(flat), `${theme} --mc-flat = ${flat}`).toBe(0);
    }
  });
});
