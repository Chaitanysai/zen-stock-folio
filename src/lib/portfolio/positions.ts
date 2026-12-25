/**
 * Lot reconciliation for equity holdings.
 *
 * A stored `PortfolioStock` row is one lot: a buy, plus its sale when the row
 * is closed. When rows carry stable statement/fill IDs (`tradeId`), identical
 * economics with distinct trade IDs remain separate transactions, exact replays
 * are skipped, and changed economics under an existing trade ID surface as a
 * `conflicting-revision`.
 *
 * For legacy rows without trade IDs:
 * - **duplicate**: two rows identical in every recorded field after ticker
 *   normalisation. Typical cause: the same file imported twice.
 * - **superseded**: an open lot and a closed lot with the same source, market,
 *   ticker, entry date, entry price and quantity (or fully covered by linked
 *   closed slices via `parentLotId`). The closed row records the later state.
 * - **ambiguous-overlap**: an unlinked open lot and closed slice share the same
 *   source, market, ticker and basis with compatible or missing dates and uncertain
 *   quantities. Keep the record visible, but exclude its unresolved balance.
 * - **over-closed**: linked sales exceed the open lot. Retain the recorded
 *   sales, but exclude the unresolved long balance instead of implying a short.
 * - **possible-duplicate**: the same lot from two different sources. Both are
 *   kept, because two accounts can genuinely hold the same lot, but the match
 *   is disclosed.
 * - **missing-from-snapshot**: a broker holding omitted by a complete snapshot
 *   for its connection. History is preserved without fabricating a sale.
 * - **conflicting-revision**: a row sharing a fill identity (`tradeId`) with an
 *   earlier row but reporting different economics.
 *
 * Input rows are never modified. Callers decide what to show.
 */

import type { PortfolioStock } from "@/data/sampleData";
import {
  classifyTransactionStatus,
  compareTransactionDates,
  isChronologyValid,
  isClosedPosition,
  isOpenPosition,
  parseCanonicalDate,
} from "./transactionContract";

export type LotIssueKind =
  | "duplicate"
  | "superseded"
  | "possible-duplicate"
  | "invalid-quantity"
  | "invalid-status"
  | "invalid-chronology"
  | "missing-from-snapshot"
  | "summary-unresolved"
  | "summary-corroborated"
  | "conflicting-revision"
  | "ambiguous-overlap"
  | "missing-parent"
  | "invalid-parent"
  | "cross-account-parent"
  | "cross-broker-parent"
  | "conflicting-parent"
  | "conflicting-sale"
  | "over-closed";

export const exclusionReasons: Partial<Record<LotIssueKind, string>> = {
  duplicate: "Duplicate of another stored row",
  superseded: "Open copy of a lot recorded as sold",
  "invalid-quantity": "No positive quantity",
  "invalid-status": "Needs reconciliation: invalid or unsupported transaction status",
  "invalid-chronology": "Needs reconciliation: exit date precedes opening date",
  "missing-from-snapshot": "Not reported in latest broker snapshot — review required",
  "summary-unresolved": "Needs reconciliation: broker summary only. Quantity is reported, cost and value excluded",
  "summary-corroborated": "Supporting summary for a confirmed opening. Already counted in the trade balance",
  "conflicting-revision": "Needs reconciliation: conflicting revision for existing trade ID",
  "missing-parent": "Needs reconciliation: referenced opening not found",
  "invalid-parent": "Needs reconciliation: invalid opening reference",
  "cross-account-parent": "Needs reconciliation: opening belongs to another account",
  "cross-broker-parent": "Needs reconciliation: opening belongs to another broker",
  "conflicting-parent": "Needs reconciliation: multiple openings share the parent ID",
  "conflicting-sale": "Needs reconciliation: conflicting sale execution revisions",
  "over-closed": "Needs reconciliation: linked sales exceed the opening quantity",
  "ambiguous-overlap": "Needs reconciliation: unlinked partial sale or uncertain lot match, remaining quantity unknown",
};

const REVIEW_PRIORITY: Partial<Record<LotIssueKind, number>> = {
  "invalid-status": 1,
  "invalid-chronology": 2,
  "conflicting-sale": 3,
  "conflicting-parent": 4,
  "cross-broker-parent": 5,
  "cross-account-parent": 6,
  "invalid-parent": 7,
  "missing-parent": 8,
  "over-closed": 9,
  "ambiguous-overlap": 10,
};

export interface LotIssue {
  /** Index of the affected row in the input. */
  index: number;
  kind: LotIssueKind;
  /** A standalone historical sale cannot be applied to the referenced opening. */
  historyOnly?: boolean;
  /** Index of the row it matches, when there is one. */
  of?: number;
  ticker: string;
}

export interface LotReconciliation {
  /** Indexes of open rows that count toward active holdings. */
  activeIndexes: number[];
  /** Indexes of closed rows that count toward realised results. */
  closedIndexes: number[];
  /** Remaining active quantity when closed slices are explicitly linked via `parentLotId`. */
  effectiveQuantities: Map<number, number>;
  /** Confirmed sale index to opening index. Unallocated history never consumes quantity. */
  allocations: Map<number, number>;
  issues: LotIssue[];
}

export const effectiveQuantity = (
  reconciliation: Pick<LotReconciliation, "effectiveQuantities">,
  index: number,
  row: Pick<PortfolioStock, "quantity">,
): number => reconciliation.effectiveQuantities.get(index) ?? row.quantity;

const INDIAN = new Set(["NSE", "BSE"]);

/** Read-only projection. Storage, row references and edit forms use the original.
 * Zero is the existing unpriced sentinel, never a market value. */
export function positionView(stock: PortfolioStock, quantity = stock.quantity): PortfolioStock {
  const cmp = stock.broker?.priceKnown === false ? 0 : stock.cmp;
  return quantity === stock.quantity && cmp === stock.cmp ? stock : { ...stock, quantity, cmp };
}

/** Uppercase, trimmed ticker. Indian listings also lose a `.NS` / `.BO` suffix. */
export function canonicalTicker(ticker: string, market: string | undefined): string {
  const upper = ticker.trim().toUpperCase();
  return INDIAN.has(market ?? "NSE") ? upper.replace(/\.(NS|BO)$/, "") : upper;
}

const sourceOf = (row: PortfolioStock) => row.broker
  ? JSON.stringify([row.broker.provider, row.broker.connectionId, row.broker.instrumentId, row.broker.key])
  : row.source ?? "manual";
const marketOf = (row: PortfolioStock) => row.market ?? "NSE";
// Execution is the narrowest reference. Never substitute a shared order ID.
const fillReference = (row: PortfolioStock) => {
  for (const field of ["executionId","tradeId","transactionId"] as const) {
    const value=row[field]?.trim();
    if (value) return JSON.stringify([field,value]);
  }
  return "";
};
const statementIdOf = (row: PortfolioStock) => row.statementId?.trim() || "";
const lotIdOf = (row: PortfolioStock) => row.lotId?.trim() || "";
const parentLotIdOf = (row: PortfolioStock) => row.parentLotId?.trim() || "";

/** Identity of the buy itself, independent of source. */
const normalizedEntryDate = (row: PortfolioStock): string =>
  parseCanonicalDate(row.entryDate) ?? (row.entryDate?.trim() || "");

const buyKey = (row: PortfolioStock) =>
  [marketOf(row), canonicalTicker(row.ticker, row.market), normalizedEntryDate(row), row.entryPrice, row.quantity].join("|");

/** Stable execution/fill identity when the row carries a `tradeId`. */
const fillKey = (row: PortfolioStock): string | null => {
  const tradeId = fillReference(row);
  if (!tradeId) return null;
  const classified = classifyTransactionStatus(row.status);
  if (!classified.ok) return null;
  return [
    sourceOf(row),
    marketOf(row),
    canonicalTicker(row.ticker, row.market),
    statementIdOf(row),
    tradeId,
    // The same execution can be reported as both a purchase and its sale.
    classified.lifecycle === "ACTIVE" ? "open" : "closed",
  ].join("|");
};

/** Every recorded field that makes two rows the same record. */
const recordKey = (row: PortfolioStock) =>
  [
    sourceOf(row),
    buyKey(row),
    row.isin ?? "",
    JSON.stringify([row.tradeId,row.executionId,row.transactionId,row.brokerRef]),
    row.statementBasis==="summary-open-unresolved"
      ? JSON.stringify([row.statementBasis,row.statementAsOf,row.statementCost,row.statementValue,row.statementUnrealizedPnl])
      : "",
    statementIdOf(row),
    row.orderId ?? "",
    row.status,
    row.exitPrice ?? "",
    parseCanonicalDate(row.exitDate) ?? (row.exitDate?.trim() || ""),
    row.currency ?? "",
    row.costKnown ?? "",
    row.statementBasis==="open-balance" ? JSON.stringify([row.statementAsOf,row.statementValue,row.statementUnrealizedPnl]) : "",
    lotIdOf(row),
    row.parentLotId == null ? null : parentLotIdOf(row) || "<invalid>",
  ].join("|");

const validQuantity = (row: PortfolioStock) => Number.isFinite(row.quantity) && row.quantity > 0;

export function reconcileLots(rows: readonly PortfolioStock[]): LotReconciliation {
  const issues: LotIssue[] = [];
  const effectiveQuantities = new Map<number, number>();
  // Resolve the full stored set before selecting any opening or allocating a sale.
  const openingVersions = new Map<string, Set<string>>();
  for (const row of rows) {
    const key = fillKey(row);
    if (!key || !isOpenPosition(row)) continue;
    const versions = openingVersions.get(key) ?? new Set<string>();
    versions.add(recordKey(row));
    openingVersions.set(key,versions);
  }
  const firstByFill = new Map<string, number>();
  const firstRecordWithoutFill = new Map<string, number>();
  const kept: number[] = [];
  const conflictingSales = new Set<number>();
  const saleRecords = new Map<string, number>();

  rows.forEach((row, index) => {
    const ticker = canonicalTicker(row.ticker, row.market);
    if (row.statementBasis==="summary-open-unresolved") {
      issues.push({index,kind:"summary-unresolved",ticker});
      return;
    }
    if (!validQuantity(row)) {
      issues.push({ index, kind: "invalid-quantity", ticker });
      return;
    }
    const statusCheck = classifyTransactionStatus(row.status);
    if (!statusCheck.ok) {
      issues.push({ index, kind: "invalid-status", ticker });
      return;
    }
    if (statusCheck.lifecycle === "CLOSED" && !isChronologyValid(row.entryDate, row.exitDate)) {
      issues.push({ index, kind: "invalid-chronology", ticker });
      return;
    }
    if (row.broker?.snapshotState === "missing_from_snapshot") {
      issues.push({ index, kind: "missing-from-snapshot", ticker });
      return;
    }
    const fKey = fillKey(row);
    if (fKey !== null) {
      if ((openingVersions.get(fKey)?.size ?? 0) > 1) {
        issues.push({ index, kind: "conflicting-revision", ticker });
        return;
      }
      const seenFill = firstByFill.get(fKey);
      if (isClosedPosition(row)) {
        const key = JSON.stringify([fKey, recordKey(row)]);
        const repeat = saleRecords.get(key);
        if (repeat !== undefined) {
          issues.push({ index, kind: "duplicate", of: repeat, ticker });
          return;
        }
        saleRecords.set(key, index);
        if (seenFill !== undefined) {
          conflictingSales.add(seenFill);
          conflictingSales.add(index);
          kept.push(index);
          return;
        }
      }
      if (seenFill !== undefined) {
        if (recordKey(rows[seenFill]) === recordKey(row)) {
          issues.push({ index, kind: "duplicate", of: seenFill, ticker });
        } else {
          issues.push({ index, kind: "conflicting-revision", of: seenFill, ticker });
        }
        return;
      }
      firstByFill.set(fKey, index);
      kept.push(index);
      return;
    }
    const key = recordKey(row);
    const seen = firstRecordWithoutFill.get(key);
    if (seen !== undefined) {
      issues.push({ index, kind: "duplicate", of: seen, ticker });
      return;
    }
    firstRecordWithoutFill.set(key, index);
    kept.push(index);
  });

  // Resolve identities across the entire ledger before spending any sale.
  const scope = (r: PortfolioStock) => JSON.stringify([sourceOf(r), marketOf(r), canonicalTicker(r.ticker, r.market)]);
  const openings = new Map<string, number[]>();
  const parents = new Map<string, number[]>();
  const links = new Map<number, number[]>();
  const pending = new Map<number, number[]>();
  const review = new Map<number, LotIssue>();
  const allocations = new Map<number, number>();
  const add = <K,>(map: Map<K, number[]>, key: K, index: number) => {
    const list = map.get(key);
    if (list) list.push(index);
    else map.set(key, [index]);
  };
  const flag = (index: number, kind: LotIssueKind, of?: number) => {
    const old = review.get(index);
    const nextRank = REVIEW_PRIORITY[kind] ?? 99;
    const oldRank = old ? (REVIEW_PRIORITY[old.kind] ?? 99) : 100;
    if (!old || nextRank < oldRank) {
      review.set(index, { index, kind, of, ticker: canonicalTicker(rows[index].ticker, rows[index].market) });
    }
  };
  for (const index of kept) {
    const row = rows[index];
    if (!isOpenPosition(row)) continue;
    const group=scope(row);
    add(openings, group, index);
    if (lotIdOf(row)) add(parents, lotIdOf(row), index);
  }
  for (const indexes of openings.values()) {
    // Two independent snapshots cannot be added together or mixed with fills.
    if (indexes.length > 1 && indexes.some(i=>rows[i].statementBasis==="open-balance")) {
      for (const i of indexes) flag(i,"ambiguous-overlap");
    }
  }
  const hasKnownEntryDate = (row: PortfolioStock): boolean =>
    row.acquisitionDateKnown !== false &&
    row.broker?.acquisitionDateKnown !== false &&
    parseCanonicalDate(row.entryDate) !== null;
  const closedIndexes: number[] = [];
  for (const index of kept) {
    const sale = rows[index];
    if (!isClosedPosition(sale)) continue;
    const local = (openings.get(scope(sale)) ?? []).filter(i =>
      !sale.isin || !rows[i].isin || sale.isin === rows[i].isin);
    const parent = parentLotIdOf(sale);
    const matches = parents.get(parent) ?? [];
    const targets = local.filter(i => lotIdOf(rows[i]) === parent && parent !== "");
    const sameBatch = local.filter(i => {
      const open = rows[i];
      if (open.statementBasis==="open-balance" && !parentLotIdOf(sale) &&
          open.statementControl && open.statementControl===sale.statementControl &&
          sale.statementSection && sale.statementSection===open.statementSection &&
          sale.isin && sale.isin===open.isin && !fillReference(open) && !fillReference(sale)) return false;
      const saleEntry = parseCanonicalDate(sale.entryDate);
      const openEntry = parseCanonicalDate(open.entryDate);
      const datesCompatible = !saleEntry || !openEntry || saleEntry === openEntry;
      return datesCompatible && sale.entryPrice === open.entryPrice;
    });
    const identityMatches = local.filter(i => fillReference(sale) && fillReference(rows[i]) === fillReference(sale) &&
      statementIdOf(rows[i]) === statementIdOf(sale));
    if (conflictingSales.has(index)) {
      flag(index, "conflicting-sale");
      for (const i of targets.length ? targets : local) flag(i, "conflicting-sale", index);
      continue;
    }
    if (sale.parentLotId != null) {
      if (targets.length && identityMatches.some(i => !targets.includes(i))) {
        for (const i of [...targets, ...identityMatches]) flag(i, "conflicting-parent", index);
        flag(index, "conflicting-parent");
        continue;
      }
      if (targets.length === 1) {
        const target = rows[targets[0]];
        if (hasKnownEntryDate(target) && sale.exitDate?.trim() && !isChronologyValid(target.entryDate, sale.exitDate)) {
          flag(targets[0], "invalid-chronology", index);
          flag(index, "invalid-chronology", targets[0]);
          continue;
        }
        add(links, targets[0], index);
      } else {
        const provider = (r: PortfolioStock) => r.broker?.provider ?? r.source ?? "manual";
        const kind = !parent ? "invalid-parent" : targets.length ? "conflicting-parent"
          : !matches.length ? "missing-parent"
          : matches.every(i => provider(rows[i]) !== provider(sale)) ? "cross-broker-parent"
          : matches.every(i => provider(rows[i]) !== provider(sale) ||
            rows[i].broker?.connectionId !== sale.broker?.connectionId) ? "cross-account-parent" : "invalid-parent";
        for (const i of targets.length ? targets : local) flag(i, kind, index);
        flag(index, kind);
        // An independently recorded sale in another account remains historical.
        // It can never consume an opening outside its own scope.
        if (local.length || !matches.length) continue;
        review.get(index)!.historyOnly = true;
      }
    } else {
      const candidates = sameBatch.filter(i => !fillReference(rows[i]) || !fillReference(sale) ||
        (fillReference(rows[i]) === fillReference(sale) && statementIdOf(rows[i]) === statementIdOf(sale)));
      const identified = candidates.filter(i => fillReference(sale) && fillReference(rows[i]) === fillReference(sale));
      const plausible = identified.length ? identified : candidates;
      if (plausible.length === 1 && sale.quantity === rows[plausible[0]].quantity) {
        const candidate = rows[plausible[0]];
        const validMatchedDates =
          hasKnownEntryDate(candidate) &&
          hasKnownEntryDate(sale) &&
          compareTransactionDates(candidate.entryDate, sale.entryDate) === 0;
        const chronologyOk = isChronologyValid(candidate.entryDate, sale.exitDate);
        if ((identified.length || validMatchedDates) && chronologyOk) {
          add(pending, plausible[0], index);
        } else if (!chronologyOk) {
          flag(plausible[0], "invalid-chronology", index);
          flag(index, "invalid-chronology", plausible[0]);
          continue;
        } else {
          for (const i of plausible) flag(i, "ambiguous-overlap", index);
        }
      } else {
        for (const i of plausible) flag(i, "ambiguous-overlap", index);
      }
    }
    closedIndexes.push(index);
  }

  const activeIndexes: number[] = [];
  const openBuy = new Map<string, number>();
  for (const index of kept) {
    const row = rows[index];
    if (!isOpenPosition(row)) continue;
    const ticker = canonicalTicker(row.ticker, row.market);
    const rowTradeId = fillReference(row);
    const linked = links.get(index) ?? [];
    const exact = pending.get(index) ?? [];
    if (exact.length && (linked.length || exact.length > 1)) flag(index, "ambiguous-overlap", exact[0]);
    const sales = linked.length ? linked : exact;
    const sold = sales.reduce((sum, i) => sum + rows[i].quantity, 0);
    if (sold > row.quantity) {
      review.delete(index);
      issues.push({ index, kind: "over-closed", of: sales[0], ticker });
      continue;
    }
    if (review.has(index)) continue;
    for (const i of sales) allocations.set(i, index);
    if (sold === row.quantity) {
      issues.push({ index, kind: "superseded", of: sales[0], ticker });
      continue;
    }
    if (sold) effectiveQuantities.set(index, row.quantity - sold);

    // Cross-source possible duplicate disclosure (distinct trade IDs never flag each other).
    const other = openBuy.get(buyKey(row));
    if (other !== undefined && sourceOf(rows[other]) !== sourceOf(row)) {
      const otherTradeId = fillReference(rows[other]);
      if (!(rowTradeId && otherTradeId && rowTradeId !== otherTradeId)) {
        issues.push({ index, kind: "possible-duplicate", of: other, ticker });
      }
    } else if (other === undefined) {
      openBuy.set(buyKey(row), index);
    }
    activeIndexes.push(index);
  }

  // A matching summary is source evidence, never a second lot. Re-evaluate on
  // every projection so removing the corroborating balance restores review.
  for (const issue of issues) {
    if (issue.kind !== "summary-unresolved") continue;
    const summary = rows[issue.index];
    const evidence = summary.statementEvidence;
    const summaries = evidence?.filter(e=>/^scrip level$/i.test(e.sheet.trim()));
    if (!summary.isin || !summaries?.length) continue;
    const matching = (openings.get(scope(summary)) ?? []).filter(i => {
      const open = rows[i];
      return open.statementBasis === "open-balance" && open.statementControl &&
        open.isin === summary.isin && open.quantity === summary.quantity &&
        (!summary.statementAsOf || summary.statementAsOf === open.statementAsOf) &&
        summary.statementCost != null && summary.statementCost === open.statementCost &&
        summary.statementValue != null && summary.statementValue === open.statementValue &&
        summary.statementUnrealizedPnl === open.statementUnrealizedPnl &&
        summaries.every(e=>e.quantity===open.quantity && e.cost===open.statementCost &&
          e.value===open.statementValue && e.mark===open.statementValue! / open.quantity &&
          e.unitCost===open.entryPrice && e.unrealized===open.statementUnrealizedPnl &&
          (!e.asOf||e.asOf===open.statementAsOf));
    });
    if (matching.length === 1 && activeIndexes.includes(matching[0])) {
      issue.kind = "summary-corroborated";
      issue.of = matching[0];
    }
  }
  issues.push(...review.values());
  issues.sort((a, b) => a.index - b.index);
  return { activeIndexes, closedIndexes, effectiveQuantities, allocations, issues };
}

export interface ImportConflict {
  row: PortfolioStock;
  existing: PortfolioStock;
  reason: string;
}

export interface ImportFilterResult {
  /** Copy-on-write enrichment of existing records, committed with accepted rows. */
  updatedStored?: PortfolioStock[];
  accepted: PortfolioStock[];
  /** Rows dropped because the same record is already stored or repeated in the file. */
  skipped: number;
  /** Rows sharing an existing fill ID (`tradeId`) with conflicting economics. */
  conflicts: ImportConflict[];
}

/**
 * Filter incoming import rows against stored rows and earlier incoming rows.
 *
 * - Rows with distinct `tradeId` values remain separate even when economics match.
 * - Exact replay of a `tradeId` (matching economics) is skipped.
 * - Opening revisions are surfaced in `conflicts`. Distinct sale revisions are retained for ledger review.
 * - Rows without a `tradeId` continue to deduplicate by full normalized record.
 */
export function findDuplicateImports(
  stored: readonly PortfolioStock[],
  incoming: readonly PortfolioStock[],
): ImportFilterResult {
  const seenByFill = new Map<string, PortfolioStock>();
  const seenWithoutFill = new Map<string, number>();
  let updatedStored: PortfolioStock[] | undefined;
  const balanceControls = new Set(incoming
    .filter(r => r.statementBasis === "open-balance" && r.statementControl && r.isin)
    .map(r => JSON.stringify([sourceOf(r), r.market, r.isin, r.statementSection, r.statementControl])));
  const saleRecords = new Set<string>();
  for (const [index, row] of stored.entries()) {
    const fKey = fillKey(row);
    if (fKey !== null) {
      seenByFill.set(fKey, row);
      saleRecords.add(JSON.stringify([fKey, recordKey(row)]));
    }
    else seenWithoutFill.set(recordKey(row), index);
  }

  const accepted: PortfolioStock[] = [];
  const conflicts: ImportConflict[] = [];
  let skipped = 0;
  for (const row of incoming) {
    const statusCheck = classifyTransactionStatus(row.status);
    if (!statusCheck.ok) {
      conflicts.push({
        row,
        existing: row,
        reason: statusCheck.reason ?? "Invalid transaction status.",
      });
      continue;
    }
    const fKey = fillKey(row);
    if (fKey !== null) {
      // Retain each distinct revision once, including conflicts with stored openings.
      const key = JSON.stringify([fKey, recordKey(row)]);
      if (saleRecords.has(key)) {
        skipped += 1;
        continue;
      }
      saleRecords.add(key);
      const existing=seenByFill.get(fKey);
      if (existing && isOpenPosition(row)) {
        conflicts.push({row,existing,reason:"Conflicting opening retained for review."});
      }
      seenByFill.set(fKey, row);
      accepted.push(row);
      continue;
    }

    const key = recordKey(row);
    const index = seenWithoutFill.get(key);
    if (index !== undefined) {
      // The same historical sale may arrive again with a corroborated balance.
      // Only that exact duplicate can supply its missing control. Never infer
      // membership from a matching ticker, price or aggregate alone.
      const previous = index < stored.length ? (updatedStored ?? stored)[index] : accepted[index - stored.length];
      if (row.statementBasis==="summary-open-unresolved" && previous.statementBasis===row.statementBasis) {
        const evidence = [...new Map([...(previous.statementEvidence??[]),...(row.statementEvidence??[])]
          .map(e=>[JSON.stringify([e.sheet,e.row,e.quantity,e.cost,e.unitCost,e.value,e.mark,e.buyDate,e.asOf,e.unrealized]),e]))
          .entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,e])=>e);
        const reason=[row.reconciliationReason,previous.reconciliationReason].filter(Boolean).sort()[0];
        const sourceRow=Math.min(row.statementRow??Infinity,previous.statementRow??Infinity);
        if (JSON.stringify(evidence)!==JSON.stringify(previous.statementEvidence??[]) ||
            reason!==previous.reconciliationReason || sourceRow<(previous.statementRow??Infinity)) {
          const combined={...previous,statementEvidence:evidence,...(reason&&{reconciliationReason:reason}),
            ...(Number.isFinite(sourceRow)&&{statementRow:sourceRow})};
          if(index<stored.length){
            updatedStored??=stored.slice();
            updatedStored[index]=combined;
          }else accepted[index-stored.length]=combined;
        }
      }
      if (row.statementControl && !previous.statementControl && row.isin &&
          row.statementBasis === "trade" && previous.statementBasis === "trade" &&
          statusCheck.lifecycle === "CLOSED" && row.statementSection === "Trade Level" &&
          previous.statementSection === row.statementSection &&
          previous.statementCost === row.statementCost && previous.statementValue === row.statementValue &&
          previous.statementPnl === row.statementPnl &&
          balanceControls.has(JSON.stringify([sourceOf(row), row.market, row.isin, row.statementSection, row.statementControl]))) {
        const enriched = { ...previous, statementControl: row.statementControl };
        if (index < stored.length) {
          updatedStored ??= stored.slice();
          updatedStored[index] = enriched;
        } else {
          accepted[index - stored.length] = enriched;
        }
      }
      skipped += 1;
      continue;
    }
    seenWithoutFill.set(key, stored.length + accepted.length);
    accepted.push(row);
  }
  return { accepted, skipped, conflicts, ...(updatedStored ? { updatedStored } : {}) };
}
