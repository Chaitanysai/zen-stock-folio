/**
 * DEV-only visual-test harness activation.
 *
 * The harness renders the signed-in dashboard from synthetic data so the UI can
 * be screenshotted without a real account. It is inert unless BOTH hold:
 *
 *   1. `import.meta.env.DEV` — Vite folds this to a literal `false` in production
 *      builds, so every branch guarded by it is removed from `dist/`.
 *   2. The page URL carries `?visualTest=fixture`.
 *
 * There is no environment variable, build flag or stored setting that can turn
 * the harness on in a production build. Keep the `import.meta.env.DEV` operand
 * first in every expression here so the production fold stays obvious.
 */
/**
 * `base`: the default synthetic portfolio (`?visualTest=fixture`).
 * `loss`: the same holdings with every active position priced below cost
 * (`?visualTest=fixture-loss`), so the hero shows a negative gain.
 */
export type FixtureVariant = "base" | "loss";

export const getVisualTestVariant = (): FixtureVariant | null => {
  if (!import.meta.env.DEV) return null;
  try {
    const value = new URLSearchParams(window.location.search).get("visualTest");
    if (value === "fixture") return "base";
    if (value === "fixture-loss") return "loss";
    return null;
  } catch {
    return null;
  }
};

export const isVisualTestFixtureActive = (): boolean => getVisualTestVariant() !== null;
