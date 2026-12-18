/**
 * Client-side registry of supported benchmark indices — display metadata only.
 *
 * This duplicates `functions/api/_lib/indexRegistry.ts` on purpose. See design
 * D2: the server must not import from `src/` (different runtime, different
 * tsconfig, and the browser bundle must not gain a server dependency) while the
 * client must render an index label, currency and locale *before* any network
 * call returns. A single shared module would force one of those two.
 *
 * The duplication is safe because it is tested: `indexRegistry.test.ts` asserts
 * every id and currency here matches the server registry exactly, so drift is a
 * failing test rather than a silent mismatch between what the UI labels and what
 * the API returns.
 *
 * The `exchange` field is typed with the shared `ExchangeId` union from
 * `tradingCalendar`, so a calendar-less exchange name cannot be introduced here.
 *
 * Symbols are unadjusted close series. See docs/market-calendar.md.
 */

import type { ExchangeId } from "./tradingCalendar";

export interface IndexDisplay {
  /** Stable id sent to and echoed by `/api/index-history`. */
  id: string;
  /** Display name, matching the server registry's `name`. */
  name: string;
  /** Short label for narrow controls (selector chips, detail headings). */
  shortName: string;
  /** ISO 4217 currency of the index's values. */
  currency: string;
  /** Exchange whose trading calendar governs this index. */
  exchange: ExchangeId;
  /** Locale used for digit grouping and number formatting. */
  locale: string;
}

/**
 * Registry order is display order — the selector renders it as given, so the
 * two Indian indices precede the two US ones.
 */
export const INDEX_DISPLAY: readonly IndexDisplay[] = [
  {
    id: "NIFTY50",
    name: "NIFTY 50",
    shortName: "NIFTY 50",
    currency: "INR",
    exchange: "NSE",
    locale: "en-IN",
  },
  {
    id: "SENSEX",
    name: "BSE SENSEX",
    shortName: "SENSEX",
    currency: "INR",
    exchange: "BSE",
    locale: "en-IN",
  },
  {
    id: "SP500",
    name: "S&P 500",
    shortName: "S&P 500",
    currency: "USD",
    exchange: "NYSE",
    locale: "en-US",
  },
  {
    id: "NASDAQ",
    name: "NASDAQ Composite",
    shortName: "NASDAQ",
    currency: "USD",
    exchange: "NASDAQ",
    locale: "en-US",
  },
] as const;

/** Id of the index selected when the view first opens. */
export const DEFAULT_INDEX_ID = "NIFTY50";

const BY_ID = new Map(INDEX_DISPLAY.map((entry) => [entry.id, entry]));

/** Resolves an index id for display, or `null` when it is not registered. */
export const resolveIndexDisplay = (id: string | null | undefined): IndexDisplay | null =>
  id ? BY_ID.get(id) ?? null : null;

export const INDEX_DISPLAY_IDS: readonly string[] = INDEX_DISPLAY.map((entry) => entry.id);
