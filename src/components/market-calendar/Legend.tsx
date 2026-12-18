/**
 * The legend: the five heat steps plus every non-result state.
 *
 * Its job is to be *exhaustive*, not decorative. A colour scale whose legend
 * omits a state the grid can render is worse than no legend at all, because it
 * implies the missing state means nothing. `legendEntries` enumerates from the
 * same unions the grid uses, and `legend.test.ts` asserts each one has a swatch
 * the stylesheet actually defines.
 *
 * Direction is carried by hue, so the swatches alone cannot convey it — each
 * entry states its meaning in words ("Larger gain", "Smaller loss") and the
 * grid prints a signed percentage in every cell. Hue is reinforcement here, not
 * the only channel.
 */

import type { CellVisual } from "./CalendarCell";
import { HEAT_STEPS } from "@/lib/market/heatScale";

export interface LegendEntry {
  /** The visual whose class styles the swatch. */
  visual: CellVisual;
  /** Which group the entry belongs to, for the heading structure. */
  group: "scale" | "session" | "no-result";
  /** What the entry means, in words — the cue that survives colour blindness. */
  text: string;
}

/**
 * Every state the grid can produce, in the order a reader needs them: the scale
 * first (strongest gain → strongest loss), then the non-result states.
 */
export const legendEntries = (): LegendEntry[] => {
  const scale: LegendEntry[] = [
    { visual: "pos-2", group: "scale", text: "Larger gain" },
    { visual: "pos-1", group: "scale", text: "Smaller gain" },
    { visual: "flat", group: "scale", text: "Unchanged" },
    { visual: "neg-1", group: "scale", text: "Smaller loss" },
    { visual: "neg-2", group: "scale", text: "Larger loss" },
  ];

  const noResult: LegendEntry[] = [
    { visual: "weekend", group: "no-result", text: "Weekend" },
    { visual: "holiday", group: "no-result", text: "Holiday" },
    { visual: "unavailable", group: "no-result", text: "No result available" },
    { visual: "pending", group: "no-result", text: "Session in progress" },
    { visual: "future", group: "no-result", text: "Not yet reached" },
  ];

  return [...scale, ...noResult];
};

/** The five heat steps the scale can assign, mirrored from `heatScale`. */
export const LEGEND_STEP_COUNT = HEAT_STEPS.length;

export const Legend = () => {
  const entries = legendEntries();
  const scale = entries.filter((entry) => entry.group === "scale");
  const rest = entries.filter((entry) => entry.group !== "scale");

  return (
    <div className="zf-mc-legend" aria-label="Calendar legend">
      <div className="zf-mc-legend-group">
        <span className="zf-mc-legend-cap">Daily change</span>
        {scale.map((entry) => (
          <span className="zf-mc-legend-item" key={entry.visual}>
            <span className={`zf-mc-swatch zf-mc-swatch--${entry.visual}`} aria-hidden="true" />
            {entry.text}
          </span>
        ))}
      </div>

      <div className="zf-mc-legend-group">
        <span className="zf-mc-legend-cap">No session result</span>
        {rest.map((entry) => (
          <span className="zf-mc-legend-item" key={entry.visual}>
            <span className={`zf-mc-swatch zf-mc-swatch--${entry.visual}`} aria-hidden="true" />
            {entry.text}
          </span>
        ))}
      </div>
    </div>
  );
};

export default Legend;
