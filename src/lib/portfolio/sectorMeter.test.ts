import { describe, expect, it } from "vitest";
import { buildSectorSegments, isConcentrated, OTHER_COLOR } from "./sectorMeter";

const s = (sector: string, percentage: number) => ({ sector, value: percentage * 10, percentage });

describe("sector meter", () => {
  it("warns at 40.0% but not at 39.9%", () => {
    expect(isConcentrated([s("IT", 40), s("Energy", 60)])).toBe(true);
    expect(isConcentrated([s("IT", 39.9), s("Energy", 35), s("Banking", 25.1)])).toBe(false);
  });

  it("never treats the Other bucket as a concentration", () => {
    expect(isConcentrated([s("Other", 55), s("IT", 30), s("Energy", 15)])).toBe(false);
  });

  it("folds sectors beyond five into a neutral Other that keeps the total", () => {
    const slices = ["A", "B", "C", "D", "E", "F", "G"].map((name, i) => s(name, [30, 20, 15, 12, 10, 8, 5][i]));
    const segments = buildSectorSegments(slices);
    expect(segments.map((x) => x.label)).toEqual(["A", "B", "C", "D", "E", "Other"]);
    expect(segments.at(-1)).toMatchObject({ pct: 13, color: OTHER_COLOR, isOther: true });
    expect(segments.reduce((sum, x) => sum + x.pct, 0)).toBe(100);
  });

  it("keeps a sector's colour when weights reorder", () => {
    const before = buildSectorSegments([s("IT", 60), s("Energy", 40)]);
    const after = buildSectorSegments([s("Energy", 70), s("IT", 30)]);
    const colour = (list: typeof before, id: string) => list.find((x) => x.id === id)?.color;
    expect(colour(after, "IT")).toBe(colour(before, "IT"));
    expect(colour(after, "Energy")).toBe(colour(before, "Energy"));
    expect(colour(before, "IT")).not.toBe(colour(before, "Energy"));
  });
});
