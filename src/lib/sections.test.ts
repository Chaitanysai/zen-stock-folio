import { describe, expect, it } from "vitest";
import { destinations, railLabels, readSection, sectionParams } from "./sections";

describe("shell destinations", () => {
  it("round trips every unique destination without changing unrelated parameters", () => {
    expect(new Set(destinations.map(item => item.id)).size).toBe(13);
    const original = new URLSearchParams("keep=1&subtab=fno");
    for (const { id } of destinations) {
      const next = sectionParams(original, id);
      expect(next.toString()).toBe("keep=1&section=" + id);
      expect(readSection(next).section.id).toBe(id);
    }
    expect(original.get("subtab")).toBe("fno");
    expect(destinations.filter(item => railLabels[item.id])).toHaveLength(6);
  });

  it.each(["", "section=__proto__", "section=unknown&subtab=fno", "section=Trades"])(
    "defaults safely for %s", query => {
      const result = readSection(new URLSearchParams(query));
      expect(result.section.id).toBe("overview");
      expect(result.subtab).toBe("equity");
    });
  it("limits the F&O selection to Trades", () => {
    const params = sectionParams(new URLSearchParams(), "trades", "fno");
    expect(readSection(params).subtab).toBe("fno");
    expect(sectionParams(params, "holdings", "fno").has("subtab")).toBe(false);
    params.set("section", "history");
    expect(readSection(params).subtab).toBe("equity");
    params.set("section", "trades");
    params.set("subtab", "options");
    expect(readSection(params).subtab).toBe("equity");
  });
});
