/**
 * Dashboard summary tiles (H-02, H-03, H-04, H-09 tile), restored from the
 * pre-release `dashboard/Summary.tsx` and rebuilt on the inputs the C2
 * dashboard already computes. No tile invents a figure: a day move exists only
 * for a lot whose quote passed `dayMoveQuote`, and a missing value is "—".
 */

import type { PortfolioStock } from "@/data/sampleData";
import { dayPnlInr, isCostKnown, positionKey, rateFor, isValidPrice } from "./valuation";
import { isOpenPosition } from "./transactionContract";

export interface DayMoveInput {
  stock: PortfolioStock;
  /** `true` when this lot's quote passed the current-session gate. */
  eligible: boolean;
  /** Per-share native change against the previous close. */
  change: number | null;
  changePercent: number | null;
}

export interface DayMover {
  key: string;
  ticker: string;
  name: string;
  dayPnl: number;
  dayPct: number | null;
}

export interface DayMovers {
  gainer: DayMover | null;
  loser: DayMover | null;
  /** Every listing with an eligible move, largest absolute INR move first. */
  rows: DayMover[];
  /** Listings with no eligible current-session move. */
  missing: number;
}

/** Day movers by listing: lots of one instrument add up, never double count. */
export function dayMovers(inputs: DayMoveInput[], usdInr: number | null): DayMovers {
  const byKey = new Map<string, DayMover>();
  const all = new Set<string>();
  for (const { stock, eligible, change, changePercent } of inputs) {
    const key = positionKey(stock);
    all.add(key);
    if (!eligible) continue;
    const pnl = dayPnlInr(stock, change, usdInr);
    if (pnl === null || !Number.isFinite(pnl)) continue;
    const row = byKey.get(key) ?? {
      key, ticker: stock.ticker, name: stock.stockName || stock.ticker, dayPnl: 0,
      dayPct: changePercent !== null && Number.isFinite(changePercent) ? changePercent : null,
    };
    row.dayPnl += pnl;
    byKey.set(key, row);
  }
  const rows = [...byKey.values()].sort((a, b) => Math.abs(b.dayPnl) - Math.abs(a.dayPnl) || a.ticker.localeCompare(b.ticker));
  const up = rows.filter((r) => r.dayPnl > 0).sort((a, b) => b.dayPnl - a.dayPnl);
  const down = rows.filter((r) => r.dayPnl < 0).sort((a, b) => a.dayPnl - b.dayPnl);
  return { gainer: up[0] ?? null, loser: down[0] ?? null, rows, missing: all.size - byKey.size };
}

export interface ReturnLeader {
  key: string;
  ticker: string;
  pct: number;
  pnl: number;
}

export interface ReturnLeaders {
  gainer: ReturnLeader | null;
  loser: ReturnLeader | null;
  unpriced: number;
}

/** Top gainer and loser by return since purchase, per listing, in INR. */
export function returnLeaders(active: PortfolioStock[], usdInr: number | null): ReturnLeaders {
  const groups = new Map<string, { ticker: string; cost: number; value: number }>();
  const unpriced = new Set<string>();
  for (const stock of active) {
    if (!isOpenPosition(stock)) continue;
    const key = positionKey(stock);
    const fx = rateFor(stock, usdInr);
    if (fx === null || !isValidPrice(stock.cmp) || !isCostKnown(stock) || !(stock.entryPrice > 0) || !(stock.quantity > 0)) {
      unpriced.add(key);
      continue;
    }
    const g = groups.get(key) ?? { ticker: stock.ticker, cost: 0, value: 0 };
    g.cost += stock.entryPrice * stock.quantity * fx;
    g.value += stock.cmp * stock.quantity * fx;
    groups.set(key, g);
  }
  // A listing with one unpriced lot is not ranked: its return would be partial.
  const ranked = [...groups.entries()]
    .filter(([key]) => !unpriced.has(key))
    .map(([key, g]) => ({ key, ticker: g.ticker, pnl: g.value - g.cost, pct: ((g.value - g.cost) / g.cost) * 100 }))
    .sort((a, b) => b.pct - a.pct || a.ticker.localeCompare(b.ticker));
  const gainer = ranked.find((r) => r.pct > 0) ?? null;
  const loser = [...ranked].reverse().find((r) => r.pct < 0) ?? null;
  return { gainer, loser, unpriced: unpriced.size };
}

export interface AssetMix {
  equityValue: number | null;
  equityHoldings: number;
  equityUnpriced: number;
  fnoOpen: number;
  /** Mark-to-market gross of open contracts, `null` when none is priced. */
  fnoGross: number | null;
  fnoPriced: number;
  watchlist: number;
}

export function assetMix(input: {
  equityValueInr: number;
  pricedEquity: number;
  activeListings: number;
  unpricedEquity: number;
  fnoOpen: number;
  fnoPricedGross: number[];
  watchlist: number;
}): AssetMix {
  const priced = input.fnoPricedGross.filter(Number.isFinite);
  return {
    equityValue: input.pricedEquity > 0 ? input.equityValueInr : null,
    equityHoldings: input.activeListings,
    equityUnpriced: input.unpricedEquity,
    fnoOpen: input.fnoOpen,
    fnoGross: priced.length ? priced.reduce((s, v) => s + v, 0) : null,
    fnoPriced: priced.length,
    watchlist: input.watchlist,
  };
}
