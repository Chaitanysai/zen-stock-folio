import type { CellVisual } from "./cellVisual";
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
