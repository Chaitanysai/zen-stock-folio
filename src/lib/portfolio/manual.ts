import { US_SYMBOL_RE as US_TICKER_PATTERN } from "../market-data/symbols.ts";
import type { PortfolioStock } from "../../data/sampleData.ts";
import {
  classifyTransactionStatus,
  isChronologyValid,
  normalizeOptionalDate,
  parseCanonicalDate,
  resolveClosedStatus,
} from "./transactionContract.ts";

/**
 * Ticker shapes accepted for manual entry. The U.S. rule allows the dotted
 * class-share form (BRK.B); the market-data layer converts it to BRK-B at the
 * provider boundary.
 */
export { US_TICKER_PATTERN };
export const NSE_TICKER_PATTERN = /^[A-Z][A-Z0-9&-]{0,19}$/;

export interface ManualPositionInput {
  market: "NSE" | "US";
  ticker: string;
  stockName: string;
  /** Supplied acquisition date. Missing values stay unknown (never defaulted to today). */
  entryDate?: string;
  entryPrice: number;
  quantity: number;
  cmp?: number;
  weekHigh52?: number;
  weekLow52?: number;
  dailyChange?: number;
  exitPrice?: number;
  exitDate?: string;
  status?: PortfolioStock["status"];
  /** USD→INR at the time of purchase. Omitted when unknown — never estimated. */
  fxAtCost?: number;
  /** Separate import timestamp (ISO); never substitutes for `entryDate`. */
  importedAt?: string;
}

export function buildManualPosition(input: ManualPositionInput): PortfolioStock | null {
  const ticker = input.ticker.trim().toUpperCase();
  const pattern = input.market === "US" ? US_TICKER_PATTERN : NSE_TICKER_PATTERN;
  if (!pattern.test(ticker)) return null;
  if (!Number.isFinite(input.entryPrice) || input.entryPrice <= 0) return null;
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0) return null;

  const cmp = input.cmp !== undefined && Number.isFinite(input.cmp) && input.cmp > 0
    ? input.cmp
    : input.entryPrice;
  const fxAtCost = input.fxAtCost !== undefined && Number.isFinite(input.fxAtCost) && input.fxAtCost > 0
    ? input.fxAtCost
    : undefined;

  let status: PortfolioStock["status"] = "Active";
  if (input.status !== undefined) {
    const classified = classifyTransactionStatus(input.status);
    if (!classified.ok) return null;
    status = classified.status;
  }

  const exitPrice = input.exitPrice !== undefined && Number.isFinite(input.exitPrice) && input.exitPrice > 0
    ? input.exitPrice
    : undefined;

  // A closed row with no exit price would book the mark (cmp) as realised.
  // Reject it instead of inventing a sale price.
  if (status !== "Active" && exitPrice === undefined) return null;
  status = resolveClosedStatus(status, input.entryPrice, exitPrice);

  const rawEntryDate = normalizeOptionalDate(input.entryDate);
  const entryDate = rawEntryDate ? parseCanonicalDate(rawEntryDate) ?? undefined : undefined;
  if (rawEntryDate && !entryDate) return null;

  const rawExitDate = normalizeOptionalDate(input.exitDate);
  const exitDate = rawExitDate ? parseCanonicalDate(rawExitDate) ?? undefined : undefined;
  if (rawExitDate && !exitDate) return null;

  if (status !== "Active" && !isChronologyValid(entryDate, exitDate)) return null;

  return {
    ticker,
    stockName: input.stockName.trim() || ticker,
    ...(entryDate ? { entryDate, acquisitionDateKnown: true } : { acquisitionDateKnown: false }),
    entryPrice: input.entryPrice,
    cmp,
    weekHigh52: input.weekHigh52 ?? Math.max(cmp, input.entryPrice),
    weekLow52: input.weekLow52 ?? Math.min(cmp, input.entryPrice),
    ...(input.dailyChange !== undefined && Number.isFinite(input.dailyChange)
      ? { dailyChange: input.dailyChange }
      : {}),
    quantity: input.quantity,
    status,
    market: input.market,
    currency: input.market === "US" ? "USD" : "INR",
    source: "manual",
    ...(input.market === "US" && fxAtCost !== undefined ? { fxAtCost } : {}),
    ...(exitPrice !== undefined ? { exitPrice } : {}),
    ...(status !== "Active" && exitDate ? { exitDate } : {}),
    ...(input.importedAt ? { importedAt: input.importedAt } : {}),
  };
}
