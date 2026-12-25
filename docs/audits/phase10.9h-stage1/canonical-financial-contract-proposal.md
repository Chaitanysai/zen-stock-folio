# Canonical financial contract — proposal (not implemented)

Read-only proposal for owner review. It describes the single authoritative financial model ZenFolio should converge on so that H01–H04 and the earlier 10.4–10.9G classes of defect stop recurring. No file is changed by this document.

## Problem statement

Today the financial meaning of a broker row is decided in several places at several times:

1. at header classification (`headerSchema.ts` alias lookup + word-boundary guard),
2. at lot construction (`statementImport.ts lotsFromSheet`),
3. at preview/stock mapping (`statementPreview`),
4. at admission filtering (`findDuplicateImports`),
5. at reconciliation (`reconcileLots`, corroboration on `statementEvidence.length`),
6. at each consumer (`valuation`, `sampleData`, `ExportPortfolio`, charts).

Each layer re-derives a partial meaning from row fields. A mistake at any layer becomes a financial error on the surface that reads the result (H01 header alias gap → open position; H02 `recordKey` omits evidence → order-dependent unresolved; H03 derived-cost check skipped → contradictory `statementPnl` admitted; H04 notice placement → layout shift).

## The contract

### 1. One observation type

Every imported row, from every route, becomes one **Observation**:

```
Observation {
  observationId: stable id
  source: { broker, fileFingerprint, sheet, headerRow, rowNumber, originalHeaders[], originalValues[] }
  instrument: { isin, symbol, exchange, name }          // resolved listing, never guessed
  eventType: "BUY" | "SELL" | "OPENING_BALANCE" | "CLOSING_BALANCE" | "AGGREGATE_SALE" | "SUMMARY" | "UNKNOWN"
  quantities: { original, sold, open }                   // exactly what the source states, null when absent
  prices: { buyUnit, sellUnit, closingUnit, unitBasis }  // null when absent
  amounts: { acquisitionCost, saleProceeds, marketValue, realisedPnl, unrealisedPnl, charges }  // reported verbatim; null when absent
  dates: { buyDate, sellDate, asOf }                     // canonical ISO or null; never fabricated
  identities: { tradeId, executionId, transactionId, orderId, brokerRef, parentLotId, lotId }
  controls: { statementControl?, section, evidenceClass }
  classification: { fieldMap: rawHeader → canonicalField, rejectedFields[], reasons[] }
}
```

- The **raw header and raw value** are kept per cell (or at least the header name and reason) until the observation is accepted or quarantined. Nothing is dropped at parse time.
- Every sale-side token is either mapped to a canonical field or the observation is `UNKNOWN` and quarantined. The classifier is **closed-world** for sale/buy/amount/direction/date/quantity/price families; a missing alias blocks rather than defaults to a purchase.
- `eventType` is decided once by the classifier from explicit direction, paired legs and recognised fields. No later layer re-derives direction from "which fields are non-null".

### 2. Identity is explicit and independent of projection

```
identityKey(observation) =
  source scoping (user, broker, account if evidenced, connection)
  + instrument (ISIN or resolved symbol)
  + identity class:
      fill identity: executionId | tradeId | transactionId | brokerRef (priority, documented)
      statement balance identity: instrument + asOf + section + statementControl when present
      summary identity: instrument + asOf + section (one canonical summary per balance)
      fallback: normalised economic fingerprint (never silently treats two rows as one)
```

- A fill identity is never merged with a balance identity.
- Two distinct legitimate fill identities must remain distinct (multiplicity preserved).
- A record's identity does not depend on its projection fields (quantity, price, status) unless no stronger identity exists, and that fallback is disclosed.

### 3. Append-only evidence ledger

- The store holds observations, not just a mutable stock array.
- An import step appends observations (or marks them as a duplicate of an existing observation id) with the source fingerprint.
- Duplicate **observations** are collapsed only on exact identity; corroborating observations (same balance from a second sheet) are kept as separate evidence and unioned for the same balance identity.
- Reload and import order cannot change the set of observations; the ledger is a set, not a sequence.

### 4. One deterministic projection

```
project(evidenceSet, policy) -> CountedModel
```

- Pure function of the evidence set; no dependence on insertion order or on which copy arrived first.
- Groups evidence by scoped instrument and balance/fill identity; applies a documented precedence:
  - explicit fill/execution evidence outranks aggregate summary,
  - corroborated balance (detail and summary agree, with consistent multiplicity) is confirmed once,
  - unresolved summary without detail is `UNRESOLVED` and counted zero,
  - conflicting credible amounts go to `REVIEW` (quarantined), never to a confirmed total.
- Produces, per counted row: `originalQuantity`, `closedQuantity`, `effectiveQuantity`, `unresolvedQuantity`, `confirmedQuantity`, `acquisitionCost`, `saleProceeds`, `reportedRealisedPnl`, `calculatedRealisedPnl`, `reconciliationStatus`.
- One allocation engine (lot links by `parentLotId`/`lotId`, compatible batch fallback) decides sale allocation and over-closure.
- The projection is the only source of quantity and P&L arithmetic. Nothing downstream subtracts or re-sums.

### 5. Reconciliation status is first class

```
reconciliationStatus:
  CONFIRMED            quantity/cost/value all supported, arithmetic consistent
  UNRESOLVED           evidence insufficient (summary only); counted zero, shown in review
  QUARANTINED          contradiction (conflicting amounts, over-closure, invalid chronology)
  MATERIAL_DIFFERENCE  reported ≠ calculated outside tolerance (reported retained; calculated used)
  NOT_COMPARABLE       one side missing
```

### 6. Every surface consumes the same model

- Dashboard, Holdings, Trade History, Analytics, charts, CSV and XLSX read the same `CountedModel`.
- Export writes the original observation fields (raw mode) and the projected fields (reconciled mode) from the same objects; no export re-runs `reconcileLots` and re-derives `investedOf`/`plOf`.
- Warnings, notices, review lists and layout come from the model's declared review items, not from ad-hoc checks in `Index.tsx`.

### 7. Unknown stays unknown

- Missing cost, date, price or quantity is `null`, never zero or import date.
- Currency and FX conversion are part of valuation, not classification.
- Charges remain statement-level unless a per-lot allocation is explicitly evidenced; they are not sprayed onto row P&L.

## Mapping to the current code (what would change, conceptually)

- `headerSchema.ts`: replace the free-form alias allow-list and whole-word regex with a tokenising classifier and an explicit semantic registry; unknown sale-side tokens produce `UNKNOWN` with a reason. Keep existing supported aliases.
- `statementImport.ts`: `lotsFromSheet` emits an Observation instead of a `StatementLot` with derived fields; `statementPreview` maps Observations to the current `PortfolioStock` view for compatibility. Remove parsing-time corroboration/length checks from this layer.
- `positions.ts`: `reconcileLots` becomes `project(evidence)`; `findDuplicateImports` becomes an observation-id check, not a projection-key filter. `recordKey` stops deciding anything it does not fully contain.
- `Index.tsx`: consumes the projection object; `lotNotice` is derived from the projection's review list, not from `issues` ad hoc.
- `ExportPortfolio.tsx` / `valuation.ts` / `sampleData.ts`: one arithmetic implementation (the projection's), shared.
- Persistence: store the ledger (or at minimum store each observation's identity and evidence alongside the snapshot) so reload preserves order independence.

## Compatibility / migration constraints

- Existing persisted `PortfolioSnapshot` documents contain only `stocks`; the ledger/observations can be introduced as an additive field, with projection fallback for legacy rows. A migration is a separate owner decision.
- Existing export column names and meaning must stay additive; do not rename columns that external evidence already reads.
- The approved visual direction is untouched; H04 is a placement fix in the existing grid.

## Acceptance conditions for the contract

1. Importing the same statements in any order, row order or sheet order produces identical `CountedModel` values (quantity, cost, value, realised, unresolved).
2. Repeated imports are idempotent in the ledger and in the model.
3. A sale-side token not in the registry quarantines the row instead of producing a position.
4. Reported P&L is retained and compared; contradictions surface as `MATERIAL_DIFFERENCE`, not silently.
5. Missing dates/costs remain unknown through projection and reload.
6. Every surface and every export matches the model for a permanent fixture (see `permanent-financial-fixture-proposal.md`).
