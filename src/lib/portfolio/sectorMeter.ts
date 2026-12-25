/**
 * Sector meter (H-09), restored from `7a39416` and moved onto the categorical
 * `--cat-*` tokens so no sector can be read as a gain or loss colour.
 *
 * At most five named sectors get their own hue; the rest fold into "Other"
 * (neutral). A sector's hue is chosen by name order, not rank, so a change in
 * weights never repaints the survivors.
 */

export const CONCENTRATION_PCT = 40;
const NAMED = 5;
export const OTHER_COLOR = "hsl(var(--muted-foreground))";

type Slice = { sector: string; value: number; percentage: number };

export interface SectorMeterSegment {
  id: string;
  label: string;
  pct: number;
  value: number;
  color: string;
  isOther: boolean;
}

export function buildSectorSegments(slices: Slice[]): SectorMeterSegment[] {
  const ranked = [...slices].sort((a, b) => b.value - a.value || a.sector.localeCompare(b.sector));
  const named = ranked.filter((s) => s.sector !== "Other").slice(0, NAMED);
  const namedIds = new Set(named.map((s) => s.sector));
  const hueOrder = [...namedIds].sort((a, b) => a.localeCompare(b));
  const segments: SectorMeterSegment[] = named.map((s) => ({
    id: s.sector,
    label: s.sector,
    pct: s.percentage,
    value: s.value,
    color: `hsl(var(--cat-${hueOrder.indexOf(s.sector) + 1}))`,
    isOther: false,
  }));
  const rest = ranked.filter((s) => !namedIds.has(s.sector));
  if (rest.length > 0) {
    segments.push({
      id: "Other",
      label: "Other",
      pct: rest.reduce((sum, s) => sum + s.percentage, 0),
      value: rest.reduce((sum, s) => sum + s.value, 0),
      color: OTHER_COLOR,
      isOther: true,
    });
  }
  return segments;
}

/** True when one named sector holds 40.0% or more of invested cost. */
export function isConcentrated(slices: Slice[]): boolean {
  return slices.some((s) => s.sector !== "Other" && s.percentage >= CONCENTRATION_PCT);
}
