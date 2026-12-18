/**
 * Server-side registry of supported benchmark indices.
 *
 * Exactly four indices are supported. Each entry maps a stable index id to
 * the upstream symbol, display name, currency, exchange calendar and number
 * formatting locale used for that index.
 *
 * The client keeps its own copy (`src/lib/market/indexRegistry.ts`) for
 * display metadata that must be renderable before any network call returns;
 * a test asserts the two agree on ids and currencies so they cannot drift.
 *
 * Symbols are unadjusted close series. See docs/market-calendar.md for the
 * convention statement.
 */

export type ExchangeKey = "NSE" | "BSE" | "NYSE" | "NASDAQ";

export interface IndexDefinition {
  /** Stable id used in API requests. */
  id: string;
  /** Upstream provider symbol. */
  symbol: string;
  /** Display name. */
  name: string;
  /** ISO 4217 currency of the index's values. */
  currency: string;
  /** Exchange whose trading calendar governs this index. */
  exchange: ExchangeKey;
  /** Locale used for digit grouping / number formatting. */
  locale: string;
}

export const INDEX_REGISTRY: readonly IndexDefinition[] = [
  {
    id: "NIFTY50",
    symbol: "^NSEI",
    name: "NIFTY 50",
    currency: "INR",
    exchange: "NSE",
    locale: "en-IN",
  },
  {
    id: "SENSEX",
    symbol: "^BSESN",
    name: "BSE SENSEX",
    currency: "INR",
    exchange: "BSE",
    locale: "en-IN",
  },
  {
    id: "SP500",
    symbol: "^GSPC",
    name: "S&P 500",
    currency: "USD",
    exchange: "NYSE",
    locale: "en-US",
  },
  {
    id: "NASDAQ",
    symbol: "^IXIC",
    name: "NASDAQ Composite",
    currency: "USD",
    exchange: "NASDAQ",
    locale: "en-US",
  },
] as const;

const BY_ID = new Map(INDEX_REGISTRY.map((entry) => [entry.id, entry]));

/** Resolves an index id, or `null` when it is not in the registry. */
export const resolveIndex = (id: string | null | undefined): IndexDefinition | null =>
  id ? BY_ID.get(id) ?? null : null;

export const INDEX_IDS: readonly string[] = INDEX_REGISTRY.map((entry) => entry.id);
