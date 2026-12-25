/**
 * Complete-history model for the "All positions" view.
 *
 * Each stored `PortfolioStock` row is one lot with its own buy and its own exit.
 * There are no separate sell rows and no FIFO engine: a "position" here is a
 * display grouping of lots that share an instrument (`market:ticker`) and a
 * source. Every figure goes through the valuation helpers, so a missing price,
 * cost or FX rate stays unknown (`null`, rendered "—") instead of becoming zero,
 * and a USD figure is never added to an INR one without a rate.
 *
 * Aggregates are all-or-nothing: when any counted lot in a position lacks the
 * input a figure needs, the position's figure is `null` rather than a partial
 * sum that would look complete. Lots the caller marks as not counted (duplicate
 * or superseded rows) are listed but contribute to no figure.
 */

import { positionView } from "@/lib/portfolio/positions";
import type { PortfolioStock } from "@/data/sampleData";
import { parseTradingDate } from "@/lib/trading";
import { sourceLabel, sourceOf } from "@/lib/portfolio/pnlCharts";
import { rowRef } from "@/lib/portfolio/rowRef";
import {
  currencyOf,
  isCostKnown,
  isValidPrice,
  marketOf,
  positionKey,
  pricePnlInr,
  rateFor,
  realisedPnlInr,
  valueInr,
} from "@/lib/portfolio/valuation";
import { classifyTransactionStatus, isClosedPosition, isOpenPosition, transactionStatusLabel } from "@/lib/portfolio/transactionContract";

export type HistoryCurrency = "INR" | "USD" | "Unknown";

export interface HistoryLot {
  stock: PortfolioStock;
  /** Index in the caller's `stocks` array. */
  index: number;
  /** Stable row reference for edit and delete (see rowRef.ts). */
  ref: string;
  counted: boolean;
  /** Reason the lot is not counted, when it is not. */
  exclusion?: string;
  isOpen: boolean;
  /** Entry price × quantity in native currency, or null when cost is unknown. */
  costNative: number | null;
  /** Open lot: unrealised at CMP. Sold lot: realised at exit. Native currency. */
  resultNative: number | null;
  resultInr: number | null;
  /** Open lot market value in INR; null for sold lots or when unpriced. */
  valueInr: number | null;
  entryIso: string | null;
  exitIso: string | null;
}

export type HistoryStatus = "open" | "partial" | "closed" | "unvalued" | "not-counted" | "review";

export const HISTORY_STATUS_LABEL: Record<HistoryStatus, string> = {
  open: "Active",
  partial: "Partially sold",
  closed: "Closed",
  unvalued: "Historical · unvalued",
  "not-counted": "Not counted",
  review: "Needs reconciliation",
};

export interface HistoryPosition {
  /** `market:ticker|source`. Unique per position. */
  key: string;
  ticker: string;
  name: string;
  sector: string;
  market: string;
  currency: HistoryCurrency;
  source: string;
  sourceLabel: string;
  lots: HistoryLot[];
  status: HistoryStatus;
  heldQty: number;
  soldQty: number;
  /** Lots counted toward the figures. */
  countedLots: number;
  unknownCostLots: number;
  /** Counted sold lots with no derivable result (missing exit or cost). */
  unknownResultLots: number;
  avgBuy: number | null;
  /** CMP for an open position, native currency. Null when closed or unpriced. */
  price: number | null;
  /** INR per native unit, or null when the rate is unavailable. */
  fx: number | null;
  investedInr: number | null;
  marketValueInr: number | null;
  realisedNative: number | null;
  unrealisedNative: number | null;
  totalNative: number | null;
  realisedInr: number | null;
  unrealisedInr: number | null;
  totalInr: number | null;
  firstEntryIso: string | null;
  lastExitIso: string | null;
}

/** Any date the app stores (ISO, `16-Feb-2026`, `16-02-2026`, `16/02/2026`) → ISO, or null. */
export function toIsoDay(value: string | undefined | null): string | null {
  const parsed = parseTradingDate(value ?? null);
  if (!parsed || Number.isNaN(parsed.getTime())) return null;
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

/** Sum that is unknown as soon as any part is unknown. */
const strictSum = (values: (number | null)[]): number | null => {
  let total = 0;
  for (const value of values) {
    if (value === null || !Number.isFinite(value)) return null;
    total += value;
  }
  return total;
};

function buildLot(
  stocks: readonly PortfolioStock[],
  index: number,
  usdInr: number | null,
  excluded: ReadonlyMap<string, string> | undefined,
  effectiveQuantities: ReadonlyMap<number, number> | undefined,
): HistoryLot {
  const rawStock = stocks[index];
  const adjustedQty = effectiveQuantities?.get(index);
  const stock = positionView(rawStock, adjustedQty);
  const ref = rowRef(stocks, index);
  const exclusion = excluded?.get(ref);
  const statusOk = classifyTransactionStatus(stock.status).ok;
  const isOpen = isOpenPosition(stock);
  const isClosed = isClosedPosition(stock);
  const qty = !exclusion && statusOk && Number.isFinite(stock.quantity) && stock.quantity > 0 ? stock.quantity : null;
  const costKnown = isCostKnown(stock) && qty !== null;
  const costNative = costKnown ? stock.entryPrice * stock.quantity : null;

  let resultNative: number | null = null;
  let resultInr: number | null = null;
  let lotValueInr: number | null = null;
  if (costKnown) {
    if (isOpen) {
      if (isValidPrice(stock.cmp)) {
        resultNative = (stock.cmp - stock.entryPrice) * stock.quantity;
        resultInr = pricePnlInr(stock, stock.cmp, usdInr);
      }
    } else if (isClosed && isValidPrice(stock.exitPrice)) {
      resultNative = (stock.exitPrice - stock.entryPrice) * stock.quantity;
      resultInr = realisedPnlInr(stock, usdInr);
    }
  }
  if (isOpen && qty !== null && isValidPrice(stock.cmp)) lotValueInr = valueInr(stock, stock.cmp, usdInr);

  return {
    stock,
    index,
    ref,
    counted: exclusion === undefined && statusOk,
    exclusion,
    isOpen,
    costNative,
    resultNative,
    resultInr,
    valueInr: lotValueInr,
    entryIso: toIsoDay(stock.entryDate),
    exitIso: isOpen ? null : toIsoDay(stock.exitDate),
  };
}

function summarise(key: string, lots: HistoryLot[], usdInr: number | null): HistoryPosition {
  const first = lots[0].stock;
  const currency = currencyOf(first);
  const fx = rateFor(first, usdInr);
  const counted = lots.filter((lot) => lot.counted);
  const open = counted.filter((lot) => lot.isOpen);
  const sold = counted.filter((lot) => !lot.isOpen && isClosedPosition(lot.stock));
  const unknownCostLots = counted.filter((lot) => lot.costNative === null).length;
  const unknownResultLots = sold.filter((lot) => lot.resultNative === null).length;

  const heldQty = open.reduce((sum, lot) => sum + (Number.isFinite(lot.stock.quantity) ? lot.stock.quantity : 0), 0);
  const soldQty = sold.reduce((sum, lot) => sum + (Number.isFinite(lot.stock.quantity) ? lot.stock.quantity : 0), 0);

  const costNative = counted.length ? strictSum(counted.map((lot) => lot.costNative)) : null;
  const boughtQty = heldQty + soldQty;
  const avgBuy = costNative !== null && boughtQty > 0 ? costNative / boughtQty : null;
  const investedInr = costNative !== null && fx !== null ? costNative * fx : null;

  const openPrice = open.find((lot) => isValidPrice(lot.stock.cmp))?.stock.cmp ?? null;
  const price = open.length > 0 && open.every((lot) => isValidPrice(lot.stock.cmp)) ? openPrice : null;

  const unrealisedNative = open.length ? strictSum(open.map((lot) => lot.resultNative)) : null;
  const realisedNative = sold.length ? strictSum(sold.map((lot) => lot.resultNative)) : null;
  const unrealisedInr = open.length ? strictSum(open.map((lot) => lot.resultInr)) : null;
  const realisedInr = sold.length ? strictSum(sold.map((lot) => lot.resultInr)) : null;
  const marketValueInr = open.length ? strictSum(open.map((lot) => lot.valueInr)) : null;

  const parts = (open.length ? 1 : 0) + (sold.length ? 1 : 0);
  const totalNative = parts === 0 ? null : strictSum([
    ...(open.length ? [unrealisedNative] : []),
    ...(sold.length ? [realisedNative] : []),
  ]);
  const totalInr = parts === 0 ? null : strictSum([
    ...(open.length ? [unrealisedInr] : []),
    ...(sold.length ? [realisedInr] : []),
  ]);

  const needsReview = lots.some(lot => lot.exclusion?.startsWith("Needs reconciliation") || !classifyTransactionStatus(lot.stock.status).ok);
  const status: HistoryStatus = needsReview ? "review" : counted.length === 0
    ? "not-counted"
    : open.length > 0
      ? sold.length > 0 ? "partial" : "open"
      : unknownResultLots > 0 ? "unvalued" : "closed";

  const entries = lots.map((lot) => lot.entryIso).filter((v): v is string => v !== null).sort();
  const exits = lots.map((lot) => lot.exitIso).filter((v): v is string => v !== null).sort();
  const source = sourceOf(first);

  return {
    key,
    ticker: first.ticker,
    name: first.stockName ?? "",
    sector: first.sector ?? "",
    market: marketOf(first),
    currency,
    source,
    sourceLabel: sourceLabel(source),
    lots,
    status,
    heldQty,
    soldQty,
    countedLots: counted.length,
    unknownCostLots,
    unknownResultLots,
    avgBuy,
    price,
    fx,
    investedInr,
    marketValueInr,
    realisedNative,
    unrealisedNative,
    totalNative,
    realisedInr,
    unrealisedInr,
    totalInr,
    firstEntryIso: entries[0] ?? null,
    lastExitIso: exits.length ? exits[exits.length - 1] : null,
  };
}

/** Group lots into positions by instrument and source, in first-seen order. */
export function buildHistory(
  stocks: readonly PortfolioStock[],
  usdInr: number | null,
  excluded?: ReadonlyMap<string, string>,
  effectiveQuantities?: ReadonlyMap<number, number>,
): HistoryPosition[] {
  const groups = new Map<string, HistoryLot[]>();
  stocks.forEach((stock, index) => {
    const key = `${positionKey(stock)}|${sourceOf(stock)}`;
    const lot = buildLot(stocks, index, usdInr, excluded, effectiveQuantities);
    const list = groups.get(key);
    if (list) list.push(lot);
    else groups.set(key, [lot]);
  });
  return [...groups.entries()].map(([key, lots]) => summarise(key, lots, usdInr));
}

// ── Filtering ────────────────────────────────────────────────────────────────

export type HistoryFilter =
  | "all"
  | "active"
  | "partial"
  | "closed"
  | "unvalued"
  | "realised-gain"
  | "realised-loss"
  | "unrealised-gain"
  | "unrealised-loss"
  | "unknown-cost";

export const HISTORY_FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: "all", label: "All positions" },
  { value: "active", label: "Active" },
  { value: "partial", label: "Partially sold" },
  { value: "closed", label: "Closed" },
  { value: "unvalued", label: "Historical · unvalued" },
  { value: "realised-gain", label: "Realised gain" },
  { value: "realised-loss", label: "Realised loss" },
  { value: "unrealised-gain", label: "Unrealised gain" },
  { value: "unrealised-loss", label: "Unrealised loss" },
  { value: "unknown-cost", label: "Unknown cost" },
];

export type HistoryOutcome = "all" | "gain" | "loss";

export interface HistoryFilterOptions {
  query?: string;
  filter?: HistoryFilter;
  outcome?: HistoryOutcome;
  /** `all` or a source such as `manual` or `indmoney`. */
  source?: string;
  /** Inclusive ISO bounds; a position passes when any lot's entry or exit falls inside. */
  from?: string | null;
  to?: string | null;
}

// Signs are read from native-currency figures: a positive FX rate cannot flip a
// sign, so a USD position still filters correctly while its INR rate is missing.
const positive = (value: number | null) => value !== null && value > 0;
const negative = (value: number | null) => value !== null && value < 0;

function matchesFilter(position: HistoryPosition, filter: HistoryFilter): boolean {
  switch (filter) {
    // A partially sold position still holds units, so it is also Active.
    case "active": return position.heldQty > 0;
    case "partial": return position.status === "partial";
    case "closed": return position.status !== "review" && position.countedLots > 0 && position.heldQty === 0;
    case "unvalued": return position.status === "unvalued";
    case "realised-gain": return positive(position.realisedNative);
    case "realised-loss": return negative(position.realisedNative);
    case "unrealised-gain": return positive(position.unrealisedNative);
    case "unrealised-loss": return negative(position.unrealisedNative);
    case "unknown-cost": return position.unknownCostLots > 0;
    default: return true;
  }
}

export function filterHistory(
  positions: readonly HistoryPosition[],
  options: HistoryFilterOptions = {},
): HistoryPosition[] {
  const query = (options.query ?? "").trim().toLowerCase();
  const filter = options.filter ?? "all";
  const outcome = options.outcome ?? "all";
  const source = options.source && options.source !== "all" ? options.source : null;
  const from = options.from || null;
  const to = options.to || null;

  return positions.filter((position) => {
    if (!matchesFilter(position, filter)) return false;
    if (outcome === "gain" && !positive(position.totalNative)) return false;
    if (outcome === "loss" && !negative(position.totalNative)) return false;
    if (source && position.source !== source) return false;
    if (from || to) {
      const inRange = position.lots.some((lot) => [lot.entryIso, lot.exitIso].some(
        (day) => day !== null && (!from || day >= from) && (!to || day <= to),
      ));
      if (!inRange) return false;
    }
    if (!query) return true;
    return [position.ticker, position.name, position.sector, position.sourceLabel, position.market]
      .some((field) => field.toLowerCase().includes(query));
  });
}

// ── Sorting ──────────────────────────────────────────────────────────────────

export type HistorySortKey =
  | "name" | "status" | "held" | "avgBuy" | "price" | "invested" | "value"
  | "realised" | "unrealised" | "total" | "entry" | "exit";

export type SortDir = "asc" | "desc";

const STATUS_RANK: Record<HistoryStatus, number> = {
  open: 0, partial: 1, closed: 2, unvalued: 3, "not-counted": 4, review: 5,
};

const inr = (native: number | null, fx: number | null) => native === null || fx === null ? null : native * fx;

function sortValue(position: HistoryPosition, key: HistorySortKey): string | number | null {
  switch (key) {
    case "name": return position.ticker;
    case "status": return STATUS_RANK[position.status];
    case "held": return position.heldQty;
    // Cross-currency price columns sort in INR; without a rate the row sorts last.
    case "avgBuy": return inr(position.avgBuy, position.fx);
    case "price": return inr(position.price, position.fx);
    case "invested": return position.investedInr;
    case "value": return position.marketValueInr;
    case "realised": return position.realisedInr;
    case "unrealised": return position.unrealisedInr;
    case "total": return position.totalInr;
    case "entry": return position.firstEntryIso;
    case "exit": return position.lastExitIso;
    default: return null;
  }
}

/** Stable sort. An unavailable value has no rank and sits last in either direction. */
export function sortHistory(
  positions: readonly HistoryPosition[],
  key: HistorySortKey,
  dir: SortDir,
): HistoryPosition[] {
  const factor = dir === "asc" ? 1 : -1;
  return positions
    .map((position, order) => ({ position, order, value: sortValue(position, key) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value === b.value) return a.order - b.order;
        return a.value === null ? 1 : -1;
      }
      const result = typeof a.value === "string" || typeof b.value === "string"
        ? String(a.value).localeCompare(String(b.value))
        : a.value - b.value;
      return result === 0 ? a.order - b.order : result * factor;
    })
    .map((entry) => entry.position);
}

// ── CSV ──────────────────────────────────────────────────────────────────────

/**
 * Text cell. Spreadsheet apps execute a cell that begins with `= + - @`, tab or
 * CR as a formula, so such text gets a leading apostrophe. Then RFC 4180 quoting.
 */
export function csvText(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Numeric cell generated from a number, so it cannot carry a formula. */
const csvNumber = (value: number | null | undefined, digits = 2): string =>
  value === null || value === undefined || !Number.isFinite(value) ? "" : value.toFixed(digits);

export const CSV_HEADER = [
  "Ticker", "Name", "Market", "Currency", "Source", "Position status", "Lot status", "Counted",
  "Entry date", "Entry price", "Quantity", "Exit date", "Exit price", "CMP",
  "Cost (native)", "Result (native)", "Result INR",
];

const lotStatus = (stock: PortfolioStock): string => transactionStatusLabel(stock.status);

/** One CSV line per lot of each given position, in the given order. CRLF line ends. */
export function buildHistoryCsv(positions: readonly HistoryPosition[]): string {
  const lines = [CSV_HEADER.map(csvText).join(",")];
  for (const position of positions) {
    for (const lot of position.lots) {
      const { stock } = lot;
      lines.push([
        csvText(stock.ticker),
        csvText(stock.stockName),
        csvText(position.market),
        csvText(position.currency),
        csvText(position.sourceLabel),
        csvText(HISTORY_STATUS_LABEL[position.status]),
        csvText(lotStatus(stock)),
        csvText(lot.counted ? "Yes" : `No: ${lot.exclusion}`),
        csvText(stock.entryDate ?? ""),
        csvNumber(isCostKnown(stock) ? stock.entryPrice : null),
        csvNumber(Number.isFinite(stock.quantity) ? stock.quantity : null, 0),
        csvText(lot.isOpen ? "" : stock.exitDate),
        csvNumber(!lot.isOpen && isValidPrice(stock.exitPrice) ? stock.exitPrice : null),
        csvNumber(lot.isOpen && isValidPrice(stock.cmp) ? stock.cmp : null),
        csvNumber(lot.costNative),
        csvNumber(lot.resultNative),
        csvNumber(lot.resultInr),
      ].join(","));
    }
  }
  return lines.join("\r\n");
}
