/**
 * Section ids the assistant may navigate to.
 *
 * The dashboard's own list lives in `src/lib/sections.ts`, which imports React
 * icons and therefore cannot be bundled into a Pages Function. This module is
 * the dependency-free copy both sides validate against: the server only emits
 * these ids, and the client drops any navigation action whose id is not here.
 *
 * It is `src/lib/sections.ts` plus `calendar` and `brokers`, which are being
 * added to the dashboard. `sections.test.ts` fails if the two lists drift.
 */

export const ASSISTANT_SECTION_IDS = [
  "overview",
  "holdings",
  "trades",
  "history",
  "journal",
  "charts",
  "sector",
  "analytics",
  "calendar",
  "watchlist",
  "alerts",
  "news",
  "ai",
  "export",
  "brokers",
] as const;

export type AssistantSectionId = (typeof ASSISTANT_SECTION_IDS)[number];

/** Labels match the dashboard sidebar so a button reads like the menu item. */
export const ASSISTANT_SECTION_LABELS: Record<AssistantSectionId, string> = {
  overview: "Dashboard",
  holdings: "Holdings",
  trades: "Trades",
  history: "History",
  journal: "Journal",
  charts: "Charts",
  sector: "Sectors",
  analytics: "Performance",
  calendar: "Market Calendar",
  watchlist: "Watchlist",
  alerts: "Alerts",
  news: "News Feed",
  ai: "AI Insights",
  export: "Export",
  brokers: "Brokers",
};

const SECTION_SET: ReadonlySet<string> = new Set(ASSISTANT_SECTION_IDS);

export function isAssistantSectionId(value: unknown): value is AssistantSectionId {
  return typeof value === "string" && SECTION_SET.has(value);
}
