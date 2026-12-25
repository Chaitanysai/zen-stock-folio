/**
 * Read-only portfolio tools.
 *
 * Every figure is produced by `canonicalProjection.project` — the same single
 * projection the dashboard and exports consume — never by a local
 * re-derivation. Invalid statuses (such as VOID), duplicates, superseded open
 * lots, unresolved summaries, conflicting revisions, and quarantined source
 * rows are excluded from totals and disclosed alongside conflicting reported
 * realised P&L claims.
 */

import type { PortfolioStock } from "../../../../../src/data/sampleData.ts";
import { project, type CountedRow } from "../../../../../src/lib/portfolio/canonicalProjection.ts";
import {
  candleMarket,
  currencyOf,
  isValidPrice,
  marketOf,
  positionKey,
} from "../../../../../src/lib/portfolio/valuation.ts";
import { isClosedPosition } from "../../../../../src/lib/portfolio/transactionContract.ts";
import { instrumentKey } from "../../../../../src/lib/market-data/symbols.ts";
import type { Instrument } from "../../../../../src/lib/market-data/types.ts";
import type { GetHoldingDetailsArgs, GetHoldingsArgs, HoldingRow } from "../../../../../src/lib/assistant/schemas.ts";
import { MAX_QUOTE_INSTRUMENTS, loadQuotes, loadSnapshot, loadUsdInr, toolError, toolOk, type ToolContext, type ToolOutcome } from "../context";

const DEFAULT_HOLDING_LIMIT = 10;

export function countHoldings(stocks: PortfolioStock[]): number {
  const keys = new Set<string>();
  for (const stock of stocks) {
    keys.add(positionKey(stock));
  }
  return keys.size;
}

function describePositions(lots: number, holdings: number): string {
  if (lots === 0) return "no open positions";
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (lots === holdings) {
    return `${plural(lots, "active position")} across ${plural(holdings, "holding")}`;
  }
  return `${plural(lots, "active position lot")} across ${plural(holdings, "holding")}`;
}

const knownValue = (row: CountedRow): number => {
  const value = row.active ? row.marketValue : row.saleProceeds;
  return value !== null && Number.isFinite(value) ? value : 0;
};

function instrumentsToQuote(stocks: PortfolioStock[], universe: PortfolioStock[], max: number): Instrument[] {
  const unique = new Map<string, PortfolioStock>();
  for (const stock of stocks) {
    if (!candleMarket(stock, universe)) continue;
    const key = positionKey(stock);
    if (!unique.has(key)) unique.set(key, stock);
  }
  return [...unique.values()]
    .slice(0, max)
    .map((stock) => ({ market: candleMarket(stock, universe)!, ticker: stock.ticker }));
}

const quotePriceFor = (
  quotes: Record<string, { quote?: { price?: number | null } | null }>,
  stock: PortfolioStock,
  universe: PortfolioStock[],
): number | null => {
  const market = candleMarket(stock, universe);
  if (!market) return null;
  const envelope = quotes[instrumentKey({ market, ticker: stock.ticker })];
  const price = envelope?.quote?.price;
  return isValidPrice(price) ? price : null;
};

/**
 * Overlay live marks onto a copy of `stocks` without changing identity or
 * economic link fields, so `canonicalProjection.project` produces the exact
 * same classification and evidence linkage as the dashboard.
 */
function withLiveQuotes(
  stocks: PortfolioStock[],
  quotes: Record<string, { quote?: { price?: number | null } | null }>,
): PortfolioStock[] {
  return stocks.map((stock) => {
    const mark = quotePriceFor(quotes, stock, stocks);
    if (mark === null) return stock;
    return {
      ...stock,
      cmp: mark,
      ...(stock.broker ? { broker: { ...stock.broker, priceKnown: true } } : {}),
    };
  });
}

function toHoldingRow(row: CountedRow): HoldingRow {
  const { effective, amounts } = row;
  const price = row.active
    ? effective.broker?.priceKnown === false
      ? null
      : isValidPrice(effective.cmp)
        ? effective.cmp
        : null
    : isValidPrice(effective.exitPrice)
      ? effective.exitPrice
      : null;
  const pnl = row.active ? row.unrealisedPnl : row.calculatedRealisedPnl;
  const pnlPercent = pnl !== null && amounts.cost !== null && amounts.cost > 0
    ? (pnl / amounts.cost) * 100
    : null;

  return {
    ticker: effective.ticker,
    name: effective.stockName,
    market: marketOf(effective),
    quantity: effective.quantity,
    averageCost: amounts.cost !== null ? effective.entryPrice : null,
    price,
    pnl,
    pnlPercent,
    currency: currencyOf(effective),
    status: effective.status,
  };
}

const joinNotes = (notes: Array<string | null | undefined>): string | undefined => {
  const kept = notes.filter((note): note is string => Boolean(note));
  return kept.length > 0 ? kept.join(" ") : undefined;
};

function discrepancySummary(rows: CountedRow[]) {
  return rows
    .filter((row) => row.validation.pnlValidation === "MATERIAL_DIFFERENCE")
    .map((row) => ({
      ticker: row.effective.ticker,
      calculatedPnl: row.calculatedRealisedPnl,
      reportedRealisedPnl: row.reportedRealisedPnl,
      reportedValues: row.reportedValues,
    }));
}

function disclosureNotes(
  excludedCount: number,
  unresolvedCount: number,
  quarantinedCount: number,
  discrepancies: ReturnType<typeof discrepancySummary>,
): Array<string | null> {
  return [
    excludedCount > 0
      ? `${excludedCount} stored row${excludedCount === 1 ? " is" : "s are"} excluded from totals.`
      : null,
    unresolvedCount > 0
      ? `${unresolvedCount} row${unresolvedCount === 1 ? "" : "s"} need reconciliation and are excluded from confirmed totals.`
      : null,
    quarantinedCount > 0
      ? `${quarantinedCount} source row${quarantinedCount === 1 ? " is" : "s are"} quarantined for review.`
      : null,
    discrepancies.length > 0
      ? `Reported realised P&L differs from calculated gross for ${[...new Set(discrepancies.map((d) => d.ticker))].join(", ")}; only calculated gross results are counted.`
      : null,
  ];
}

/**
 * Portfolio totals: invested, current value, unrealised and realised P&L.
 */
export async function getPortfolioSummary(ctx: ToolContext): Promise<ToolOutcome> {
  const read = await loadSnapshot(ctx);
  if (read.status === "error") return toolError(read.message);

  const { stocks, ledger } = read.snapshot;
  const initial = project(stocks, null, ledger);
  if (stocks.length === 0 && initial.quarantine.length === 0) {
    return toolOk(
      "No positions are recorded in this portfolio yet.",
      { positions: 0, closedPositions: 0, quarantinedCount: 0 },
      {
        kind: "metrics",
        title: "Portfolio",
        metrics: [{ label: "Open positions", value: 0, currency: null }],
        note: "No positions recorded yet.",
      },
    );
  }

  const hasUsd = initial.counted.some((stock) => currencyOf(stock) === "USD");
  const usdInr = hasUsd ? await loadUsdInr(ctx) : null;
  const rankedActive = [...initial.rows.filter((row) => row.active)]
    .sort((a, b) => knownValue(b) - knownValue(a))
    .map((row) => row.effective);
  const quoteLoad = await loadQuotes(ctx, instrumentsToQuote(rankedActive, initial.active, MAX_QUOTE_INSTRUMENTS));
  const model = project(withLiveQuotes(stocks, quoteLoad.quotes), usdInr, ledger);

  const { active, closed, totals, pricedSales, realised, quarantine } = model;
  const realisedPnlInr = pricedSales.length > 0 ? realised : null;
  const realisedUnknown = closed.length - pricedSales.length;
  const excludedCount = model.rows.filter((row) => !row.counted).length;
  const unresolvedCount = model.rows.filter((row) => row.unresolvedQuantity > 0).length;
  const discrepancies = discrepancySummary(model.rows);

  const note = joinNotes([
    quoteLoad.note,
    hasUsd ? "USD holdings use the current USD/INR reference when available." : null,
    totals.unpricedCount > 0
      ? `${totals.unpricedCount} open position${totals.unpricedCount === 1 ? " has" : "s have"} no market price and ${totals.unpricedCount === 1 ? "is" : "are"} excluded from the value and P&L.`
      : null,
    totals.incomplete
      ? "Holdings without a known currency or conversion rate are excluded from INR totals."
      : null,
    totals.unknownCostCount > 0
      ? `${totals.unknownCostCount} priced position${totals.unknownCostCount === 1 ? " has" : "s have"} no recorded cost, so their return is unknown.`
      : null,
    realisedUnknown > 0
      ? `${realisedUnknown} closed lot${realisedUnknown === 1 ? "" : "s"} cannot be scored (missing cost, exit price or FX rate).`
      : null,
    ...disclosureNotes(excludedCount, unresolvedCount, quarantine.length, discrepancies),
  ]);

  const closedClause =
    closed.length === 0
      ? ""
      : `, and ${closed.length} closed position lot${closed.length === 1 ? "" : "s"}`;
  const summary =
    `Totals in INR: ${describePositions(active.length, countHoldings(active))}${closedClause}.` +
    (note ? ` Caveats: ${note}` : "");

  return toolOk(
    summary,
    {
      currency: "INR",
      openPositions: active.length,
      activeLots: active.length,
      holdings: countHoldings(active),
      closedPositions: closed.length,
      closedLots: closed.length,
      closedHoldings: countHoldings(closed),
      holdingsNote:
        active.length === countHoldings(active)
          ? null
          : `${active.length} lots across ${countHoldings(active)} distinct holdings; a holding can be held as several lots.`,
      investedInr: totals.investedInr,
      currentValueInr: totals.valueInr,
      unrealisedPnlInr: totals.pricePnlInr,
      pricePnlInr: totals.pricePnlInr,
      fxPnlInr: totals.fxPnlInr,
      realisedPnlInr,
      realisedUnknownLots: realisedUnknown,
      pricedCount: totals.pricedCount,
      unpricedCount: totals.unpricedCount,
      unknownCostCount: totals.unknownCostCount,
      excludedCount,
      unresolvedCount,
      quarantinedCount: quarantine.length,
      pnlDiscrepancyCount: discrepancies.length,
      pnlDiscrepancies: discrepancies,
      usdExcluded: totals.incomplete,
      quotesLive: quoteLoad.live,
    },
    {
      kind: "metrics",
      title: "Portfolio summary",
      metrics: [
        { label: "Current value", value: totals.valueInr, currency: "INR" },
        { label: "Invested", value: totals.investedInr, currency: "INR" },
        { label: "Unrealised P&L", value: totals.pricePnlInr, currency: "INR" },
        {
          label: "Realised P&L",
          value: realisedPnlInr,
          currency: "INR",
          hint: realisedUnknown > 0 ? "Some closed lots cannot be scored" : undefined,
        },
        { label: "Open positions", value: active.length, currency: null },
        { label: "Holdings", value: countHoldings(active), currency: null },
      ],
      note,
    },
  );
}

/**
 * Positions with quantity, cost, price and P&L.
 */
export async function getHoldings(ctx: ToolContext, args: GetHoldingsArgs): Promise<ToolOutcome> {
  const read = await loadSnapshot(ctx);
  if (read.status === "error") return toolError(read.message);

  const status = args.status ?? "active";
  const limit = args.limit ?? DEFAULT_HOLDING_LIMIT;
  const { stocks, ledger } = read.snapshot;

  const initial = project(stocks, null, ledger);
  const poolOf = (rows: CountedRow[]) =>
    status === "active"
      ? rows.filter((row) => row.active)
      : status === "closed"
        ? rows.filter((row) => row.counted && isClosedPosition(row.stock))
        : rows.filter((row) => row.counted);

  const initialPool = poolOf(initial.rows);
  const excludedCount = initial.rows.filter((row) => !row.counted).length;
  const unresolvedCount = initial.rows.filter((row) => row.unresolvedQuantity > 0).length;
  const discrepancies = discrepancySummary(initial.rows);

  if (initialPool.length === 0) {
    const emptyLabel =
      status === "active" ? "open positions" : status === "closed" ? "closed positions" : "positions";
    const note = joinNotes([
      `No ${emptyLabel}.`,
      ...disclosureNotes(excludedCount, unresolvedCount, initial.quarantine.length, discrepancies),
    ]);
    return toolOk(
      `There are no ${emptyLabel} in this portfolio.`,
      {
        status,
        count: 0,
        rows: [],
        excludedCount,
        unresolvedCount,
        quarantinedCount: initial.quarantine.length,
        pnlDiscrepancyCount: discrepancies.length,
      },
      { kind: "holdings", title: "Holdings", rows: [], note },
    );
  }

  const orderedInitial = [...initialPool].sort((a, b) => knownValue(b) - knownValue(a));
  const selectedKeys = new Set(orderedInitial.slice(0, limit).map((row) => row.index));
  const quoteLoad = await loadQuotes(
    ctx,
    instrumentsToQuote(
      orderedInitial.slice(0, limit).map((row) => row.effective),
      initial.active,
      MAX_QUOTE_INSTRUMENTS,
    ),
  );
  const model = project(withLiveQuotes(stocks, quoteLoad.quotes), null, ledger);
  const pool = poolOf(model.rows);
  const selected = [...pool]
    .filter((row) => selectedKeys.has(row.index))
    .sort((a, b) => knownValue(b) - knownValue(a));
  const rows = selected.map(toHoldingRow);

  const unpriced = rows.filter((row) => row.price === null).length;
  const note = joinNotes([
    pool.length > selected.length ? `Showing the ${selected.length} largest of ${pool.length}.` : null,
    quoteLoad.note,
    unpriced > 0 ? `${unpriced} position${unpriced === 1 ? " has" : "s have"} no market price.` : null,
    ...disclosureNotes(excludedCount, unresolvedCount, model.quarantine.length, discrepancySummary(model.rows)),
  ]);

  const summary =
    `${rows.length} ${status === "all" ? "" : `${status} `}position${rows.length === 1 ? "" : "s"}` +
    (pool.length > selected.length ? ` (largest ${selected.length} of ${pool.length})` : "") +
    ` across ${countHoldings(pool.map((row) => row.effective))} distinct holding${countHoldings(pool.map((row) => row.effective)) === 1 ? "" : "s"}.`;

  return toolOk(
    summary,
    {
      status,
      count: pool.length,
      shown: rows.length,
      holdings: countHoldings(pool.map((row) => row.effective)),
      excludedCount,
      unresolvedCount,
      quarantinedCount: model.quarantine.length,
      pnlDiscrepancyCount: discrepancySummary(model.rows).length,
      quotesLive: quoteLoad.live,
      rows: rows.slice(0, 20),
      truncated: rows.length > 20,
    },
    {
      kind: "holdings",
      title: status === "closed" ? "Closed positions" : status === "all" ? "All positions" : "Open positions",
      rows,
      note,
    },
  );
}

/**
 * Details for one ticker, including every counted lot.
 */
export async function getHoldingDetails(
  ctx: ToolContext,
  args: GetHoldingDetailsArgs,
): Promise<ToolOutcome> {
  const read = await loadSnapshot(ctx);
  if (read.status === "error") return toolError(read.message);

  const { stocks, ledger } = read.snapshot;
  const needle = args.ticker.trim().toUpperCase();
  const matchesTicker = (row: CountedRow) =>
    row.effective.ticker.toUpperCase() === needle &&
    (args.market === undefined || marketOf(row.effective) === args.market);

  const initial = project(stocks, null, ledger);
  const initialMatched = initial.rows.filter(matchesTicker);
  const initialCounted = initialMatched.filter((row) => row.counted);
  const excludedCount = initialMatched.filter((row) => !row.counted).length;
  const unresolvedCount = initialMatched.filter((row) => row.unresolvedQuantity > 0).length;

  if (initialCounted.length === 0) {
    if (excludedCount > 0) {
      return toolError(
        `${needle} has ${excludedCount} stored row${excludedCount === 1 ? "" : "s"}, all excluded or pending reconciliation.`,
        false,
      );
    }
    return toolError(`There is no position for ${needle} in this portfolio.`, false);
  }

  const quoteLoad = await loadQuotes(
    ctx,
    instrumentsToQuote(initialCounted.map((row) => row.effective), initial.active, MAX_QUOTE_INSTRUMENTS),
  );
  const model = project(withLiveQuotes(stocks, quoteLoad.quotes), null, ledger);
  const matched = model.rows.filter(matchesTicker);
  const counted = matched.filter((row) => row.counted);
  const rows = counted.map(toHoldingRow);
  const discrepancies = discrepancySummary(counted);
  const multipleLots = rows.length > 1;
  const note = joinNotes([
    multipleLots ? `This ticker is held as ${rows.length} separate lots.` : null,
    quoteLoad.note,
    ...disclosureNotes(excludedCount, unresolvedCount, 0, discrepancies),
  ]);

  return toolOk(
    `${rows.length} lot${rows.length === 1 ? "" : "s"} of ${needle}${multipleLots ? " (each listed separately)" : ""}.`,
    {
      ticker: needle,
      lots: rows.length,
      ambiguous: multipleLots,
      excludedCount,
      unresolvedCount,
      pnlDiscrepancyCount: discrepancies.length,
      pnlDiscrepancies: discrepancies,
      quotesLive: quoteLoad.live,
      rows,
    },
    {
      kind: "holdings",
      title: multipleLots ? `${needle} — ${rows.length} lots` : needle,
      rows,
      note,
    },
  );
}
