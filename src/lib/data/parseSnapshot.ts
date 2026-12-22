import type { PortfolioStock } from "../../data/sampleData.ts";
import type { Execution, PortfolioSnapshot } from "./snapshotTypes.ts";

/**
 * Shared structural validation for snapshot payloads coming from any cloud
 * provider. Applies the design's read defaults so old documents keep working:
 * missing `market`/`currency`/`source` become NSE/INR/manual and a missing
 * `executions` array becomes `[]`.
 */

function normalizeStock(value: unknown): PortfolioStock | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as PortfolioStock;
  if (typeof row.ticker !== "string" || !row.ticker) return null;
  const market = row.market == null ? "NSE" : typeof row.market === "string" && row.market.trim() ? row.market : "UNKNOWN";
  // Retain the established legacy currency rules. Other venues keep their
  // declared denomination when the application has no native feed.
  const currency = ["US","NYSE","NASDAQ"].includes(market) ? "USD"
    : ["NSE","BSE"].includes(market) ? "INR" : row.currency;
  return {
    ...row,
    market,
    ...(currency ? {currency} : {}),
    source: row.source === "indmoney" ? "indmoney" : "manual",
  };
}

function normalizeExecution(value: unknown): Execution | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Partial<Execution>;
  if (
    typeof row.id !== "string" ||
    !row.id ||
    (row.market !== "NSE" && row.market !== "US") ||
    typeof row.ticker !== "string" ||
    !row.ticker ||
    (row.side !== "BUY" && row.side !== "SELL") ||
    typeof row.quantity !== "number" ||
    !Number.isFinite(row.quantity) ||
    row.quantity <= 0 ||
    typeof row.price !== "number" ||
    !Number.isFinite(row.price) ||
    row.price < 0 ||
    typeof row.executedAt !== "string" ||
    Number.isNaN(Date.parse(row.executedAt)) ||
    (row.currency !== "INR" && row.currency !== "USD")
  ) {
    return null;
  }
  return {
    id: row.id,
    source: "indmoney",
    market: row.market,
    ticker: row.ticker,
    side: row.side,
    quantity: row.quantity,
    price: row.price,
    executedAt: row.executedAt,
    currency: row.currency,
  };
}

export const parseSnapshot = (value: unknown): PortfolioSnapshot | null => {
  const parsed = value as Partial<PortfolioSnapshot> | null;
  if (
    !parsed ||
    !Array.isArray(parsed.stocks) ||
    !Array.isArray(parsed.trades) ||
    !Array.isArray(parsed.watchlist) ||
    !Array.isArray(parsed.alerts)
  ) {
    return null;
  }
  return {
    stocks: parsed.stocks.map(normalizeStock).filter((row): row is PortfolioStock => row !== null),
    trades: parsed.trades,
    watchlist: parsed.watchlist,
    alerts: parsed.alerts,
    fnoTrades: Array.isArray(parsed.fnoTrades) ? parsed.fnoTrades : [],
    executions: Array.isArray(parsed.executions)
      ? parsed.executions
          .map(normalizeExecution)
          .filter((row): row is Execution => row !== null)
      : [],
  };
};
