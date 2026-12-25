import type { PortfolioStock } from "@/data/sampleData";
import { isCostKnown, isValidPrice } from "../portfolio/valuation.ts";
import type { BrokerProviderId, NormalizedHolding } from "./contracts";

/**
 * Merges broker holdings into the user's portfolio.
 *
 * Only rows carrying this connection's provenance key are updated or flagged.
 * A manually added row or another account's row is never overwritten or
 * removed, even when its ticker matches.
 *
 * Snapshot lifecycle rules:
 *  - Complete snapshots flag previously active lots from the same connection
 *    (and venue scope, if provided) as `missing_from_snapshot` without
 *    erasing history or fabricating a sale.
 *  - Partial/failed snapshots update present rows only and never flag omissions.
 *  - Missing marks remain unpriced (`cmp: 0`, `priceKnown: false`) rather than
 *    copying acquisition cost.
 *  - Missing acquisition dates remain empty (`entryDate: ""`,
 *    `acquisitionDateKnown: false`) rather than copying `syncedAt`.
 *  - Zero or missing acquisition costs remain unknown (`costKnown: false`,
 *    `averagePrice: null`) unless the holding explicitly confirms `costKnown: true`.
 */

export const brokerHoldingKey = (
  provider: BrokerProviderId,
  connectionId: string,
  instrumentId: string,
): string => `${provider}:${connectionId}:${instrumentId}`;

export interface HoldingMergeOptions {
  /** Whether `holdings` represents a complete snapshot for this connection (and venue scope). Defaults to `true`. */
  completeSnapshot?: boolean;
  /** Optional venue scope (e.g. `["NSE"]`); when supplied, only rows on these exchanges are reconciled for absence. */
  exchanges?: readonly string[];
}

export interface HoldingMergeResult {
  stocks: PortfolioStock[];
  added: number;
  updated: number;
  skipped: number;
  /** Active lots from this connection omitted by a complete snapshot and flagged for reconciliation. */
  missing: number;
}

const resolveCost = (holding: NormalizedHolding): { entryPrice: number; averagePrice: number | null; costKnown: boolean } => {
  const raw = holding.averagePrice;
  const finite = typeof raw === "number" && Number.isFinite(raw);
  if (holding.costKnown === true && finite && raw >= 0) {
    return { entryPrice: raw, averagePrice: raw, costKnown: true };
  }
  if (holding.costKnown === false || !finite || raw <= 0) {
    return { entryPrice: 0, averagePrice: null, costKnown: false };
  }
  return { entryPrice: raw, averagePrice: raw, costKnown: true };
};

// Provider, connection and broker key already match. A changed balance
// or new acquisition can invalidate the prior average even on one ISIN.
const mergedCost = (stock: PortfolioStock, holding: NormalizedHolding) => {
  const incoming = resolveCost(holding);
  const broker = stock.broker;
  if (incoming.costKnown || !broker || !isCostKnown(stock)) return incoming;
  const acquired = holding.acquiredOn?.trim();
  const unchanged = broker.snapshotState !== "missing_from_snapshot" &&
    broker.instrumentId === holding.instrumentId && stock.quantity === holding.quantity &&
    stock.ticker.trim().toUpperCase() === holding.ticker.trim().toUpperCase() &&
    (!holding.isin || !broker.isin || holding.isin === broker.isin) &&
    (!acquired || !stock.entryDate || acquired === stock.entryDate) &&
    (!holding.exchange || !broker.exchange || holding.exchange === broker.exchange);
  return unchanged ? { entryPrice: stock.entryPrice, averagePrice: stock.entryPrice, costKnown: true } : incoming;
};

const normalizedVenue = (stock: PortfolioStock): string =>
  (stock.broker?.exchange ?? stock.market ?? "").trim().toUpperCase();

export const mergeBrokerHoldings = (
  stocks: PortfolioStock[],
  provider: BrokerProviderId,
  connectionId: string,
  holdings: NormalizedHolding[],
  syncedAt: string,
  options: HoldingMergeOptions = {},
): HoldingMergeResult => {
  const completeSnapshot = options.completeSnapshot ?? true;
  const allowedExchanges = options.exchanges?.length
    ? new Set(options.exchanges.map((value) => value.trim().toUpperCase()).filter(Boolean))
    : null;

  const pending = new Map<string, NormalizedHolding>();
  for (const holding of holdings) {
    if (!Number.isFinite(holding.quantity) || holding.quantity <= 0) continue;
    pending.set(brokerHoldingKey(provider, connectionId, holding.instrumentId), holding);
  }
  const skipped = holdings.length - pending.size;

  let updated = 0;
  let missing = 0;
  const next = stocks.map((stock) => {
    const broker = stock.broker;
    if (
      !broker?.key ||
      stock.status !== "Active" ||
      broker.provider !== provider ||
      broker.connectionId !== connectionId ||
      broker.source !== "holding"
    ) {
      return stock;
    }

    const holding = pending.get(broker.key);
    if (!holding) {
      if (!completeSnapshot) return stock;
      if (allowedExchanges && !allowedExchanges.has(normalizedVenue(stock))) return stock;
      missing += 1;
      if (broker.snapshotState === "missing_from_snapshot") return stock;
      return {
        ...stock,
        broker: {
          ...broker,
          snapshotState: "missing_from_snapshot" as const,
          absentSinceSyncAt: broker.absentSinceSyncAt ?? syncedAt,
        },
      };
    }

    pending.delete(broker.key);
    updated += 1;
    const cost = mergedCost(stock, holding);
    const hasFreshPrice = isValidPrice(holding.lastPrice);
    const priorKnownPrice = broker.priceKnown !== false && isValidPrice(stock.cmp);
    const nextCmp = hasFreshPrice ? holding.lastPrice! : priorKnownPrice ? stock.cmp : 0;
    const acquiredOn = holding.acquiredOn?.trim();
    const entryDate = acquiredOn || stock.entryDate;
    const acquisitionDateKnown = acquiredOn
      ? true
      : broker.acquisitionDateKnown ?? Boolean(stock.entryDate);
    const { absentSinceSyncAt: _cleared, ...restBroker } = broker;
    void _cleared;

    return {
      ...stock,
      quantity: holding.quantity,
      entryPrice: cost.entryPrice,
      costKnown: cost.costKnown,
      entryDate,
      cmp: nextCmp,
      status: "Active" as const,
      broker: {
        ...restBroker,
        provider,
        connectionId,
        key: broker.key,
        instrumentId: holding.instrumentId,
        ...(holding.isin ? { isin: holding.isin } : {}),
        ...(holding.exchange ? { exchange: holding.exchange } : {}),
        source: "holding" as const,
        quantity: holding.quantity,
        averagePrice: cost.averagePrice,
        costKnown: cost.costKnown,
        priceKnown: hasFreshPrice || priorKnownPrice,
        ...(hasFreshPrice
          ? { lastPriceAsOf: holding.asOf }
          : broker.lastPriceAsOf
            ? { lastPriceAsOf: broker.lastPriceAsOf }
            : {}),
        acquisitionDateKnown,
        snapshotState: "present" as const,
        lastSyncedAt: syncedAt,
      },
    };
  });

  const addedRows: PortfolioStock[] = [];
  for (const [key, holding] of pending) {
    const cost = resolveCost(holding);
    const hasFreshPrice = isValidPrice(holding.lastPrice);
    const acquiredOn = holding.acquiredOn?.trim() || "";
    addedRows.push({
      ticker: holding.ticker,
      stockName: holding.ticker,
      entryDate: acquiredOn,
      entryPrice: cost.entryPrice,
      costKnown: cost.costKnown,
      cmp: hasFreshPrice ? holding.lastPrice! : 0,
      market: holding.exchange?.trim().toUpperCase() || "UNKNOWN",
      currency: holding.currency,
      quantity: holding.quantity,
      status: "Active",
      broker: {
        provider,
        connectionId,
        key,
        instrumentId: holding.instrumentId,
        ...(holding.isin ? { isin: holding.isin } : {}),
        ...(holding.exchange ? { exchange: holding.exchange } : {}),
        source: "holding",
        quantity: holding.quantity,
        averagePrice: cost.averagePrice,
        costKnown: cost.costKnown,
        priceKnown: hasFreshPrice,
        ...(hasFreshPrice ? { lastPriceAsOf: holding.asOf } : {}),
        acquisitionDateKnown: Boolean(acquiredOn),
        snapshotState: "present",
        lastSyncedAt: syncedAt,
      },
    });
  }

  return { stocks: [...next, ...addedRows], added: addedRows.length, updated, skipped, missing };
};
