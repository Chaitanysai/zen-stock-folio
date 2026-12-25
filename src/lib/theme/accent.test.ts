import { beforeEach, describe, expect, it } from "vitest";
import {
  ACCENT_FOREGROUND, ACCENT_PRESETS, ACCENT_STORAGE_KEY, ACCENT_SURFACES, ACCENT_TOKENS,
  accentHex, accentTokens, applyAccent, contrastRatio, readAccent, type AccentTheme,
} from "./accent";

const THEMES: AccentTheme[] = ["light", "dark"];

describe("accent presets", () => {
  it("restores the six historical presets in order", () => {
    expect(ACCENT_PRESETS.map((p) => p.label)).toEqual(["Ember", "Teal", "Emerald", "Steel blue", "Violet", "Rose"]);
  });

  it.each(ACCENT_PRESETS.flatMap((p) => THEMES.map((t) => [p.id, t] as const)))(
    "%s clears 4.5:1 on every %s surface and under its button text",
    (id, theme) => {
      const preset = ACCENT_PRESETS.find((p) => p.id === id)!;
      const hex = accentHex(preset, theme);
      for (const surface of ACCENT_SURFACES[theme]) expect(contrastRatio(hex, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(hex, ACCENT_FOREGROUND[theme])).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("matches C2's own primary for the default Steel blue", () => {
    const blue = ACCENT_PRESETS.find((p) => p.id === "blue")!;
    // Integer HSL rounds C2's #2740D4 by one step per channel.
    expect(contrastRatio(accentHex(blue, "light"), "#2740d4")).toBeLessThan(1.02);
    expect(accentTokens("blue", "light")).toBeNull();
  });

  it("only ever writes primary tokens, never gain, loss or chart tokens", () => {
    expect([...ACCENT_TOKENS]).toEqual(["--primary", "--primary-foreground", "--ring"]);
    for (const p of ACCENT_PRESETS) for (const t of THEMES) {
      const tokens = accentTokens(p.id, t);
      if (tokens) expect(Object.keys(tokens).sort()).toEqual([...ACCENT_TOKENS].sort());
    }
  });

  it("reads stored ids and rejects unknown values", () => {
    expect(readAccent("teal")).toBe("teal");
    expect(readAccent(JSON.stringify({ id: "rose" }))).toBe("rose");
    expect(readAccent(JSON.stringify({ accent: { h: 1, s: 2, l: 3 } }))).toBe("blue");
    expect(readAccent("javascript:alert(1)")).toBe("blue");
    expect(readAccent(null)).toBe("blue");
  });
});

describe("applyAccent", () => {
  beforeEach(() => {
    document.documentElement.removeAttribute("style");
    document.documentElement.className = "light";
    localStorage.removeItem(ACCENT_STORAGE_KEY);
  });

  it("sets the theme's lightness and clears it for the default", () => {
    applyAccent("teal");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("174 72% 27%");
    expect(document.documentElement.dataset.accent).toBe("teal");
    document.documentElement.className = "dark";
    applyAccent("teal");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("174 72% 40%");
    applyAccent("blue");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("");
    expect(document.documentElement.dataset.accent).toBeUndefined();
  });
});
