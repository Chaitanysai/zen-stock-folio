/**
 * Chart aggregates for the Charts destination (H-06).
 *
 * Every figure is derived from the same per-lot helpers the dashboard totals
 * use (`realisedPnlInr`, `rateFor`), so a chart can never disagree with the
 * headline numbers. A lot that cannot be valued is counted and disclosed,
 * never valued at zero, and USD lots without a rate are excluded rather than
 * summed as native dollars.
 */

import type { PortfolioStock } from "@/data/sampleData";
import { parseTradingDate } from "@/lib/trading";
import { isCostKnown, isValidPrice, marketOf, positionKey, rateFor, realisedPnlInr } from "./valuation";
import { isClosedPosition, isOpenPosition } from "./transactionContract";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const SOURCE_LABELS: Record<string, string> = {
  manual: "Manual",
  groww: "Groww",
  upstox: "Upstox",
  zerodha: "Zerodha",
  indmoney: "INDmoney",
};

export const sourceOf = (stock: Pick<PortfolioStock, "source" | "broker">): string => stock.broker?.provider ?? stock.source ?? "manual";
export const sourceLabel = (source: string): string => SOURCE_LABELS[source] ?? "Other";

export interface PeriodBucket {
  key: string;
  label: string;
  value: number;
  lots: number;
}

export interface RealisedPeriods {
  /** Every month from the first to the last exit, zero-filled so gaps stay visible. */
  months: PeriodBucket[];
  years: PeriodBucket[];
  /** Sum of every bucket; equals the dashboard's realised total for dated lots. */
  total: number;
  undated: number;
  unscoreable: number;
  fxExcluded: number;
}

/** Realised P&L by exit month and year, one contribution per closed lot. */
export function realisedByPeriod(closed: PortfolioStock[], usdInr: number | null): RealisedPeriods {
  const totals = new Map<string, { value: number; lots: number }>();
  let undated = 0;
  let unscoreable = 0;
  let fxExcluded = 0;
  let total = 0;

  for (const stock of closed) {
    if (!isClosedPosition(stock)) continue;
    if (rateFor(stock, usdInr) === null) { fxExcluded += 1; continue; }
    const pnl = realisedPnlInr(stock, usdInr);
    if (pnl === null || !Number.isFinite(pnl)) { unscoreable += 1; continue; }
    const date = parseTradingDate(stock.exitDate);
    if (!date) { undated += 1; continue; }
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const bucket = totals.get(key) ?? { value: 0, lots: 0 };
    bucket.value += pnl;
    bucket.lots += 1;
    totals.set(key, bucket);
    total += pnl;
  }

  if (totals.size === 0) return { months: [], years: [], total: 0, undated, unscoreable, fxExcluded };

  const keys = [...totals.keys()].sort();
  const [fy, fm] = keys[0].split("-").map(Number);
  const [ly, lm] = keys[keys.length - 1].split("-").map(Number);
  const months: PeriodBucket[] = [];
  for (let y = fy, m = fm; y < ly || (y === ly && m <= lm); m === 12 ? (y += 1, m = 1) : (m += 1)) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    const bucket = totals.get(key);
    months.push({ key, label: `${MONTHS[m - 1]} '${String(y).slice(-2)}`, value: bucket?.value ?? 0, lots: bucket?.lots ?? 0 });
  }

  const yearMap = new Map<string, PeriodBucket>();
  for (const month of months) {
    const year = month.key.slice(0, 4);
    const bucket = yearMap.get(year) ?? { key: year, label: year, value: 0, lots: 0 };
    bucket.value += month.value;
    bucket.lots += month.lots;
    yearMap.set(year, bucket);
  }

  return { months, years: [...yearMap.values()], total, undated, unscoreable, fxExcluded };
}

export interface UnrealisedHolding {
  key: string;
  label: string;
  name: string;
  value: number;
  lots: number;
}

export interface UnrealisedByHolding {
  holdings: UnrealisedHolding[];
  total: number;
  /** Open lots without a market price or an INR rate. */
  excluded: number;
}

/**
 * Open lots grouped by listing (`market:ticker`) and ranked by absolute
 * unrealised result. `cmp` must already carry the live mark the dashboard used.
 */
export function unrealisedByHolding(active: PortfolioStock[], usdInr: number | null): UnrealisedByHolding {
  const groups = new Map<string, UnrealisedHolding & { market: string; ticker: string }>();
  let excluded = 0;
  let total = 0;

  for (const stock of active) {
    if (!isOpenPosition(stock)) continue;
    const fx = rateFor(stock, usdInr);
    if (fx === null || !isValidPrice(stock.cmp) || !isCostKnown(stock) || !(stock.quantity > 0)) {
      excluded += 1;
      continue;
    }
    const value = (stock.cmp - stock.entryPrice) * stock.quantity * fx;
    const key = positionKey(stock);
    const group = groups.get(key) ?? { key, label: stock.ticker, name: stock.stockName, value: 0, lots: 0, market: marketOf(stock), ticker: stock.ticker };
    group.value += value;
    group.lots += 1;
    groups.set(key, group);
    total += value;
  }

  const tickers = new Map<string, number>();
  for (const group of groups.values()) tickers.set(group.ticker, (tickers.get(group.ticker) ?? 0) + 1);

  const holdings = [...groups.values()]
    .map(({ market, ticker, ...rest }) => ({ ...rest, label: (tickers.get(ticker) ?? 0) > 1 ? `${ticker} · ${market}` : ticker }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value) || a.label.localeCompare(b.label));

  return { holdings, total, excluded };
}

export interface OutcomeDistribution {
  wins: number;
  losses: number;
  breakEven: number;
  /** Closed lots with no derivable result; never counted as a loss. */
  unknown: number;
  fxExcluded: number;
  grossProfit: number;
  grossLoss: number;
  net: number;
}

export function outcomeDistribution(closed: PortfolioStock[], usdInr: number | null): OutcomeDistribution {
  const out: OutcomeDistribution = { wins: 0, losses: 0, breakEven: 0, unknown: 0, fxExcluded: 0, grossProfit: 0, grossLoss: 0, net: 0 };
  for (const stock of closed) {
    if (!isClosedPosition(stock)) continue;
    if (rateFor(stock, usdInr) === null) { out.fxExcluded += 1; continue; }
    const pnl = realisedPnlInr(stock, usdInr);
    if (pnl === null || !Number.isFinite(pnl)) { out.unknown += 1; continue; }
    if (pnl > 0) { out.wins += 1; out.grossProfit += pnl; }
    else if (pnl < 0) { out.losses += 1; out.grossLoss += pnl; }
    else out.breakEven += 1;
  }
  out.net = out.grossProfit + out.grossLoss;
  return out;
}

export interface SourceRow {
  source: string;
  label: string;
  lots: number;
  openLots: number;
  /** Cost of open lots in INR. */
  invested: number;
  /** `null` when no closed lot from this source has a derivable result. */
  realised: number | null;
  /** `null` when no open lot from this source has a market price. */
  unrealised: number | null;
  /** Lots left out of the INR figures (no rate, price or exit). */
  excluded: number;
}

/** Per broker/source totals. Rows sum to the portfolio totals for the same inputs. */
export function sourceBreakdown(rows: PortfolioStock[], usdInr: number | null): SourceRow[] {
  const bySource = new Map<string, SourceRow>();
  for (const stock of rows) {
    const source = sourceOf(stock);
    const row = bySource.get(source) ?? { source, label: sourceLabel(source), lots: 0, openLots: 0, invested: 0, realised: null, unrealised: null, excluded: 0 };
    row.lots += 1;
    const fx = rateFor(stock, usdInr);
    if (isOpenPosition(stock)) {
      row.openLots += 1;
      if (fx === null || !isCostKnown(stock) || !(stock.quantity > 0)) { row.excluded += 1; bySource.set(source, row); continue; }
      row.invested += stock.entryPrice * stock.quantity * fx;
      if (isValidPrice(stock.cmp)) row.unrealised = (row.unrealised ?? 0) + (stock.cmp - stock.entryPrice) * stock.quantity * fx;
      else row.excluded += 1;
    } else if (isClosedPosition(stock)) {
      const pnl = realisedPnlInr(stock, usdInr);
      if (pnl === null || !Number.isFinite(pnl)) row.excluded += 1;
      else row.realised = (row.realised ?? 0) + pnl;
    } else {
      row.excluded += 1;
    }
    bySource.set(source, row);
  }
  return [...bySource.values()].sort((a, b) => b.invested - a.invested || b.lots - a.lots || a.label.localeCompare(b.label));
}
