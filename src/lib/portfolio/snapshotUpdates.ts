import { positionKey } from "./valuation";
import type { PortfolioSnapshot } from "@/lib/data/snapshotTypes";
import type { TradeJournalEntry } from "@/data/sampleData";

/**
 * Builds the stocks patch for a journal edit. Callers must apply the patch
 * through the snapshot pipeline (`applySnapshot`) so `snapshotRef` and the
 * persisted snapshot stay in sync — updating stocks state directly is what
 * caused notes to be overwritten by the next mutation.
 */
export function journalNotesPatch(
  snapshot: PortfolioSnapshot,
  ticker: string,
  notes: TradeJournalEntry,
): Pick<PortfolioSnapshot, "stocks"> {
  const matches = (stock: PortfolioSnapshot["stocks"][number]) =>
    ticker.includes(":") ? positionKey(stock) === ticker : stock.ticker === ticker;
  if (!snapshot.stocks.some(matches)) {
    return { stocks: snapshot.stocks };
  }

  return {
    stocks: snapshot.stocks.map((stock) =>
      matches(stock) ? { ...stock, notes } : stock,
    ),
  };
}
