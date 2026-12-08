import type { PortfolioStock } from "@/data/sampleData";
import { buildManualPosition } from "@/lib/portfolio/manual";

export const EMPTY_FORM = {
  market: "NSE" as "NSE" | "US",
  ticker: "",
  stockName: "",
  entryDate: "",
  entryPrice: "",
  quantity: "",
  exitPrice: "",
  exitDate: "",
  status: "Active" as PortfolioStock["status"],
};

export type TransactionForm = typeof EMPTY_FORM;

export interface QuoteSnapshot {
  cmp: number | null;
  high: number | null;
  low: number | null;
  change: number | null;
}

/** Identity of the instrument a quote was requested for. */
export const quoteRequestKey = (market: "NSE" | "US", ticker: string): string =>
  `${market}:${ticker.trim().toUpperCase()}`;

/**
 * True only when a quote response still belongs to the current form. A response
 * for the previous market or ticker must be dropped, not saved as the CMP.
 */
export const isCurrentQuote = (
  requestedKey: string,
  form: Pick<TransactionForm, "market" | "ticker">,
): boolean => requestedKey === quoteRequestKey(form.market, form.ticker);

const localDateKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** A blank entry date means "today" to `buildManualPosition`. */
export const isEntryTodayOrBlank = (entryDate: string, now: Date = new Date()): boolean => {
  const value = entryDate.trim();
  return value === "" || value === localDateKey(now);
};

/**
 * The FX rate at cost is only knowable for a lot opened today. A back-dated
 * entry gets no rate rather than today's rate mislabelled as the historical
 * one; the UI then says FX P&L is unavailable.
 */
export const fxAtCostAt = (
  market: "NSE" | "US",
  entryDate: string,
  rate: number | null,
  now: Date = new Date(),
): number | undefined =>
  market === "US" && rate !== null && Number.isFinite(rate) && rate > 0 && isEntryTodayOrBlank(entryDate, now)
    ? rate
    : undefined;

export function buildDialogPosition(
  form: TransactionForm,
  quote: QuoteSnapshot,
  fxRate: number | null,
  now: Date = new Date(),
): PortfolioStock | null {
  return buildManualPosition({
    market: form.market,
    ticker: form.ticker,
    stockName: form.stockName,
    entryDate: form.entryDate || undefined,
    entryPrice: parseFloat(form.entryPrice),
    // Number, not parseInt: "1.5" must reach buildManualPosition's integer guard
    // instead of being silently truncated to 1.
    quantity: Number(form.quantity),
    cmp: quote.cmp ?? undefined,
    weekHigh52: quote.high ?? undefined,
    weekLow52: quote.low ?? undefined,
    dailyChange: quote.change ?? undefined,
    status: form.status,
    fxAtCost: fxAtCostAt(form.market, form.entryDate, fxRate, now),
    ...(form.exitPrice ? { exitPrice: parseFloat(form.exitPrice) } : {}),
    ...(form.exitDate ? { exitDate: form.exitDate } : {}),
  });
}
