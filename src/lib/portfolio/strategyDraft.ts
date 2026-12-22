import { normalizeSymbol } from "../market-data/symbols.ts";
import type { TradeStrategy } from "@/data/sampleData";

export function strategyDraft(form: Record<string,string>, trades: TradeStrategy[], original?: TradeStrategy | null) {
  const ticker = form.ticker.trim().toUpperCase();
  if (!normalizeSymbol(ticker) ||
      trades.some(t => t.ticker !== original?.ticker && t.ticker.toUpperCase() === ticker)) {
    return { error: "Enter a unique NSE ticker." } as const;
  }
  const {entryPrice,target1,target2,target3,stopLoss,trailingStopLoss} = form;
  const prices = [entryPrice,target1,target2,target3,stopLoss,trailingStopLoss];
  if (!prices.every(v => /^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(v) && Number.isFinite(+v) && +v > 0)) {
    return { error: "Enter a positive price for each field. Use up to two decimal places." } as const;
  }
  return { trade: {ticker, livePrice:original?.livePrice ?? 0, entryPrice:+entryPrice,
    target1:+target1, target2:+target2, target3:+target3,
    stopLoss:+stopLoss, trailingStopLoss:+trailingStopLoss} } as const;
}
