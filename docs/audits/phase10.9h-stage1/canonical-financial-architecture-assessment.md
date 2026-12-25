# Canonical financial architecture assessment

Read-only. HEAD `d884a58729435e906b24c9399b264dc665ff2c46`.

## Bottom line

ZenFolio does not have a single authoritative financial pipeline. It has:

- one mutable `PortfolioSnapshot` (mostly `stocks: PortfolioStock[]`),
- two import routes with different header vocabularies (template CSV vs broker statement) feeding the same array through `findDuplicateImports`,
- one reconciliation result (`reconcileLots`) that is recomputed on every render and consumed inconsistently,
- several independent maths functions recomputing the same money,
- and no persistent evidence ledger.

Every finding in the 10.9G Stage 3 acceptance (H01–H04) is a symptom of this shape: an input the classifier does not understand is demoted to a different financial meaning (H01); a reconciliation rule reads the presence of evidence on whichever row arrived first (H02); a validation compares the reported number with a variable that is optional (H03); and the presentation layer reads the reconciliation's notice list as a layout block (H04).

## Layer map (20 layers requested)

| # | Layer | Where it lives now | Multiple / duplicated? |
|---|---|---|---|
| 1 | Broker file ingestion | `src/components/ImportTradesDialog.tsx` lines 84–170; `workbookGuard.ts`; `xlsx` | One entry point, two route branches (template vs statement). INDmoney sync is a separate path (`syncPlan.ts`). |
| 2 | Header normalization | `headerSchema.ts normalizeHeaderCell` (shared) | One function; but the **vocabulary** applied after it differs by route (`statementOnly`, `templateNames`, `inspectHeaders.ambiguous`). |
| 3 | Canonical financial schema | `headerSchema.ts` `CanonicalField`, `ALIASES`, `inspectHeaders` | Competing: `CanonicalField` union + `templateNames` + `statementOnly` live in the same file but are applied differently. `csvImport.ts` has `REQUIRED_FIELDS`; `statementImport.ts` has `IDENTITY_FIELDS` and `NUMERIC_FIELDS`. |
| 4 | Transaction classification | `statementImport.ts lotsFromSheet` (closure), `statementPreview` (status), `transactionContract.ts classifyTransactionStatus`, `resolveClosedStatus` | Multiple; each layer can override the previous. |
| 5 | Transaction identity | `positions.ts fillKey` (`executionId`/`tradeId`/`transactionId` priority), `recordKey` fallback; `statementImport.ts assignFingerprints` removed, `statementFingerprint` legacy | Two identity models: explicit fill ids vs fill-less record key built from projection fields. |
| 6 | Evidence preservation | fields on `PortfolioStock`: `statementEvidence`, `statementControl`, `statementBasis`, `statementCost`, `statementValue`, `statementAsOf`, `statementPnL` | No ledger; evidence lives only inside rows that survive admission. |
| 7 | Duplicate resolution | `positions.ts findDuplicateImports` + `reconcileLots` duplicate/supersede/conflict paths | Two dedupe passes (admission filter and reconciliation) using the same `recordKey`, not an evidence merge. |
| 8 | Opening-position reconciliation | `statementImport.ts parseStatementSheets` lines 618–680 (corroboration), `statementPreview`; `reconcileLots` corroboration pass | Split across parse and count; length-1 evidence rule. |
| 9 | Sale allocation | `positions.ts reconcileLots` allocations/effectiveQuantities/parentLotId; `fifo.ts` for INDmoney | Two allocation engines (statement lots vs INDmoney FIFO). |
| 10 | Acquisition-cost calculation | `statementImport` derives `buyPrice`/`buyValue`; `valuation.isCostKnown`, `portfolioTotals`; `ExportPortfolio.investedOf`; `sampleData.calcInvestedValue` | Recomputed in at least three places. |
| 11 | Realised P&L | `valuation.realisedPnlInr`; `sampleData.calcProfitLoss`; `fifo.deriveClosedLots`; `statementPnl` reported | Multiple independent formulas; reported never reconciled after admission. |
| 12 | Unrealised P&L | `valuation.pricePnlInr`; `sampleData.calcProfitLoss`; `ExportPortfolio.plOf` | Multiple. |
| 13 | Market valuation | `valuation.portfolioTotals`, `positionView`, `toInrStocks`, `fxPnlInr`; `Index.tsx` live quote overlay | One main module but `Index.tsx` joins `live` prices separately. |
| 14 | Canonical portfolio state | `PortfolioSnapshot` in `src/lib/data/snapshotTypes.ts`; persisted by `firestorePortfolioStore.ts`; loaded via `parseSnapshot.ts` | Single mutable snapshot; no separate ledger. |
| 15 | Persistence | `src/lib/data/firestorePortfolioStore.ts` setDoc whole document; `Index.tsx applySnapshot`; `local/services.mjs` for dev | Whole-document overwrite, no append-only log. |
| 16 | Dashboard presentation | `src/pages/Index.tsx` lines 950–1200, `DashboardStats.tsx`, `summaryTiles.ts`, `lotNotice` | Consumes `reconcileLots` + `portfolioTotals`; notice placement is in the same grid. |
| 17 | Holdings presentation | `PortfolioTable.tsx`, `Index.tsx` holdings tab, `PositionHistoryTable.tsx` | Consumes `reconcileLots` effective rows; has its own filter/paginate. |
| 18 | Analytics | `TradeAnalytics.tsx`, `RiskAnalysis.tsx`, `PortfolioCharts.tsx`, `pnlCharts.ts`, `TradeHistory.tsx` | Uses `sampleData.calcProfitLoss` and `valuation.realisedPnlInr`; some recompute. |
| 19 | CSV export | `ExportPortfolio.tsx` lines 20–90, `csv.ts` | Recomputes `reconcileLots` on stored rows; own `investedOf`/`plOf`. |
| 20 | XLSX export | `ExportPortfolio.tsx` lines 139–208 (same builders) | Same recomputation, SheetJS write. |

## Where financial interpretation is duplicated

- **Header interpretation**: `headerSchema.ts ALIASES` (statement) vs `templateNames`/`statementOnly` (template); `csvImport.ts REQUIRED_FIELDS`; `statementImport.ts NUMERIC_FIELDS`. H01 lives here.
- **Closure/status**: `lotsFromSheet`, `statementPreview`, `classifyTransactionStatus`, `resolveClosedStatus`, `isClosedPosition`, `reconcileLots`.
- **P&L arithmetic**: `valuation.realisedPnlInr`, `valuation.pricePnlInr`, `sampleData.calcProfitLoss`, `sampleData.calcInvestedValue`, `sampleData.calcFinalValue`, `ExportPortfolio.investedOf/plOf`, `fifo.deriveClosedLots`, `pnlCharts`.
- **Quantity**: raw `row.quantity`; `reconcileLots.effectiveQuantities`; `positionView`; export `Effective Counted Quantity` computed from the reconciliation again in `ExportPortfolio.tsx` lines 50–67.
- **Reconciliation**: `reconcileLots` (Index, PortfolioTable, export) but `lotNotice` also re-interprets `lotCheck.issues` independently (kind filtering, labels) and `Instrument selects` etc.

## Do Dashboard, Holdings, Analytics and exports consume the same canonical model?

They call `reconcileLots` and `portfolioTotals`, so they mostly agree on totals for **surviving rows**. They do not share:

- the same P&L arithmetic (see above);
- the same handling of `statementPnl` (only export shows it; Dashboard's realised uses calculated P&L);
- the same open vs historical column semantics (`ExportPortfolio` recomputes reconciliation and effective quantity, `PortfolioTable` uses `effectiveQuantity` helper);
- the same warning text (`Index.tsx lotNotice` labels differ from `positions.ts exclusionReasons`);
- the same concept of unresolved: `reconcileLots.issues` vs `PortfolioStock.statementBasis === "summary-open-unresolved"` used in filters.

## Components that reinterpret raw broker data

- `ImportTradesDialog.tsx` (routing and preview).
- `statementImport.ts` (`lotsFromSheet`, `parseStatementSheets`, `statementPreview`) — builds rows and derives prices.
- `positions.ts` (`findDuplicateImports`, `reconcileLots`) — reinterprets row status/evidence.
- `csvImport.ts` — template route.
- `ExportPortfolio.tsx` — rebuilds reconciliation from stored rows for export.
- `Index.tsx` — `live` quote overlay changes `cmp` (a valuation, not interpretation), but `handlePortfolioAdd`/`handlePortfolioImport`/`handlePortfolioEdit` mutate `stocks` directly.

## Inconsistent representations of the quantities and amounts

| Concept | Where it lives | Consistency issue |
|---|---|---|
| Original quantity | `PortfolioStock.quantity` | Never changes; treated as both original and current in some places. |
| Closed quantity | `reconcileLots` allocation sums; export `Closed Quantity` | Only explicit when `parentLotId`/linked; otherwise ambiguous. |
| Effective quantity | `reconcileLots.effectiveQuantities`, `positionView`, export column | Recomputed per consumer (export recomputes; `PortfolioTable` uses helper). |
| Unresolved quantity | `statementBasis === "summary-open-unresolved"` and `issues` | Two different notions; summary corroboration is a length test; `lotNotice` counts non-historyOnly issues. |
| Confirmed quantity | `activeIndexes`/`closedIndexes` in `reconcileLots` | Recomputed on every render; not persisted; can disagree with what a row says about itself. |
| Acquisition cost | `entryPrice * quantity`, `statementCost`, `derivedBuyValue`, `calcInvestedValue` | Multiple sources with `costKnown` flag. |
| Sale proceeds | `exitPrice * quantity`, `statementValue`, `derivedSellValue`, `derivedSellPrice * quantity` | Recomputed; `statementValue` not always equal to derived when reported only. |
| Reported realised P&L | `statementPnl` | Stored; never reconciled with calculated; `export` shows both but no status. |
| Calculated realised P&L | `valuation.realisedPnlInr`, `calcProfitLoss`, `ExportPortfolio.plOf` | Same formula written in three places; all use `exitPrice − entryPrice` times quantity, no charges. |

## Source-level evidence by finding

- **H01**: `headerSchema.ts` lines 90–98 (compact alias list), 126–132 (normalizer), 158 (`fieldFor`), 183–185 (word-boundary guard); `statementImport.ts` lines 286–410 (no sale evidence → open); `csvImport.ts` 27–34 (routing).
- **H02**: `statementImport.ts` 640–680 (summary emission and evidence array), 755–771 (stock mapping), `positions.ts` 180–199 (`recordKey`), 499–573 (`findDuplicateImports`), 203–287 and 450–469 (`reconcileLots` corroboration and length-1 rule).
- **H03**: `statementImport.ts` 326–370 (derivation), 342–362 (conditional raw-value checks), 819–840 (storage of `statementPnl`), `valuation.ts` 399–403 (`realisedPnlInr`), `ExportPortfolio.tsx` 176–180.
- **H04**: `Index.tsx` 955–958 (`c2-overview` children, `lotNotice`), 668–691 (`lotNotice` construction), `c2.css` 87–95 (rail pinned to row 2).

## Canonical financial contract (proposal)

See `canonical-financial-contract-proposal.md`; one source of truth: a typed **normalized observation** produced by the classifier, stored in an append-only evidence set, reduced by a pure deterministic **projection** function into one canonical **counted model** used by every surface and by both exports. Nothing outside the classifier may interpret a raw broker column; nothing outside the projection may compute quantities, cost, values, or P&L.
