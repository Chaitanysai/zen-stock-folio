# Historical architecture comparison (Phase 10.4 → 10.9G)

Read-only. HEAD `d884a58729435e906b24c9399b264dc665ff2c46`, branch `release/zenfolio-c2`.
The historical implementation `7388ae7` (`fix(portfolio): stop Groww imports duplicating holdings`, 2026-11-03) was inspected via `git show` only and not restored or checked out.

## Timeline of the financial code

| Phase | Independent result | Main financial change observed in the tree |
|---|---|---|
| 10.4 | FAIL 85/100 — F104-01 open exposure, F104-02 one sale to two purchases | Baseline statement import existed; reconciliation was mostly per-row. |
| 10.5 | Engineering fix for F104-01..05 | Introduced `positions.ts` reconciliation scaffolding (linked lots, parent ids, over-closure, quantity conservation). |
| 10.6 | FAIL 83/100 — row-order-sensitive CSV template, blanks creating closure | `csvImport.ts` hardened, `parseSnapshot` normalisation; template route still separate from statement route. |
| 10.9A | Historical data recovery and V2 comparison | Recovery of 10.9C fixtures and baseline; no production change. |
| 10.9D | Groww/Zerodha statement remediation — engineering complete | `statementImport.ts` extended with structural broker detection, `statementPreview`, typed cells, opening balances, summary control fields, `statementEvidence`, `statementControl`, `statementBasis`. |
| 10.9E | HOLD — E01..E04 (summary disappearance, altered price, identity collisions, compact sale headers) | Independent acceptance exposed four defects. |
| 10.9F Stage 2/2.1/2.2 | Engineering remediation rounds | The `headerSchema.ts` alias registry was created and shared by both parser paths; `statement109d.test.ts` and `statementImport.test.ts` grew. |
| 10.9F Stage 3 | NOT ACCEPTED 72/100 — order dependence (144 units), compact sale headers became open purchases | `positions.ts` summary corroboration (`summary-corroborated`), `statementEvidence.length === 1` rule; `statementImport.ts` `statementControl` binding; `findDuplicateImports` enrichment. |
| 10.9G Stage 1 | Root-cause investigation (E01 evidence merge, E04 header classification) | Proposal docs only. |
| 10.9G Stage 2 | 6 files changed (statementImport, positions, Index, headerSchema, ExportPortfolio, statement109d.test) | `summarisedBy` symmetric comparison for Scrip Level; enrichment of statementControl on replay; evidence retention; compact aliases added. |
| 10.9G Stage 3 | NOT ACCEPTED 74/100 — H01 SaleProceeds, H02 duplicate summary order, H03 reported P&L, H04 dashboard | No source changes; this stage. |

Exact file blob hashes for every commit are preserved in `docs/audits/phase10.9g-stage1/historical-implementation-investigation.json`; the 7388ae7 blob of `src/lib/statementImport.ts` is `757f3f7e3ae85bf35daaa9de17c2a91bc8fa44ac`, matching the Stage 3 Statement of that investigation.

## The architecture that existed before the remediation cycles (7388ae7)

`src/lib/statementImport.ts` (781 lines) was a single module containing:

- `ALIASES` alias table and `normalizeHeaderCell`, `parseStatementNumber`, `parseStatementDate` (lines ~85-230);
- `detectHeaderRows` / `detectHeaderRow` / `hasNumericEvidence` (lines ~260-420);
- `lotsFromSheet` (lines ~430-487) — closure derived from `sellDate` / `sellPrice` / `sellValue`, `closed = sellDate !== null || derivedSellPrice !== null || sellValue !== null`; **any sale evidence implied closure**;
- `detectStatementBroker` and `summarisedBy` (superseded summary sheets simply skipped);
- `parseStatementSheets` — flat list of `StatementLot`;
- `createIsinResolver` / `resolveLots` / `toPortfolioStock` / `assignFingerprints` / `statementKey` — replace-by-source model.

`src/lib/portfolio/positions.ts` (at 7388ae7) was a **build** layer: `buildPositions(stocks)`, `summarisePositions`, `realisedByMonthFromPositions`, `unrealisedByHolding`, `outcomeDistribution`, `sourceBreakdown`. It did **not** contain `reconcileLots`. There was no deduplication/reconciliation of overlapping stored rows; the import planner was expected to replace or skip rows by fingerprint/statement key.

Characteristics of that state:

- One parser, one alias table, one closure rule.
- `statementImport` decided a row's lifecycle at parse time (no separate transaction direction, no summary evidence).
- `detectStatementBroker` accepted broker identity from filename evidence.
- No typed cell model, no exclusion reasons, no `statementBasis`, no `statementControl`, no `statementEvidence`, no `statementPnl`/`statementCost` provenance distinction.
- `PortfolioStock` had `statementFingerprint`, `statementPnl`, `entryDate` optional and `cmp` sentinel.

## What was replaced and partially rewritten

| Component | 7388ae7 | HEAD |
|---|---|---|
| Header vocabulary | one alias table inside `statementImport.ts` | `src/lib/portfolio/headerSchema.ts` aliases + `inspectHeaders` + `statementOnly` + template `templateNames`, shared by statement and template paths |
| Normalization | strips `[^a-z0-9&/ ]`, keeps `/` | strips `[^a-z0-9& ]`, lowercases, handles `%`/`inr` noise; still no CamelCase split |
| Closure rule | any sale evidence -> closed | explicit `direction`, `closedFromStatus`, `hasSaleEvidence`, `purchaseOnly`, strict sale columns, `closed` construction |
| Summary sheet handling | `summarisedBy` skips Scrip Level when Trade Level covers it | `summarisedBy` keeps Scrip Level and corroborates; summary values validated against detail; unresolved summary rows emitted |
| Reconciliation | none (`positions.ts` was build only) | `reconcileLots` with effective quantities, allocations, `LotIssue` taxonomy, `findDuplicateImports`, `statementControl`, `statementEvidence` |
| Identity | `statementFingerprint` (content-based, occurrence-suffixed) | `executionId`/`tradeId`/`transactionId`/`brokerRef` priority (`fillKey`) plus fill-less `recordKey` |
| Evidence | none | optional fields on a `PortfolioStock` row |
| Import planner | replace one source wholesale | append + deduplicate in `Index.tsx handlePortfolioImport` through `findDuplicateImports` |
| Exports | Portfolio sheet and CSV | raw and reconciled CSV/XLSX with `Reported` vs `Calculated` and reconciliation columns |

## Invariants lost or weakened across the transition

1. **Single closure decision → multi-path classification.** Closure is now inferred in several places: `lotsFromSheet` (`closed`), `statementPreview` (status + `resolveClosedStatus`), `transactionContract` (`classifyTransactionStatus`), `reconcileLots` (`isClosedPosition`), `valuation.realisedPnlInr`. Each path can disagree.
2. **One alias table → two routing vocabularies with different eligibility.** `headerSchema.ts` `fieldFor` is shared, but `statementOnly` (lines 166-168) and template `templateNames` + the `ambiguous` list mean the same header can route as template, ambiguous, or statement depending on the column set. A previously merely ignored column now silently passes on the statement route.
3. **Closed-by-sale-evidence → closed-only-by-recognised-sale-field.** In 7388ae7 any of `sellDate`/`derivedSellPrice`/`sellValue` implied closure. In HEAD closure still depends on those fields, but the vocabulary tightened (e.g. `SaleProceeds` is not mapped), so a sale-bearing row with an unknown header now is treated as a purchase. This is a regression in behaviour despite the stricter checks.
4. **Flat lot list → row-embedded evidence.** The typed evidence introduced in 10.9D (`statementBasis`, `statementControl`, `statementEvidence`, `statementCost`, `statementValue`, `statementAsOf`, `statementUnrealizedPnl`) lives on `PortfolioStock`, not in an immutable ledger. Deduplication keys only include a subset of it (`recordKey`). Evidence can therefore be dropped by a first-arrival collision, which is the H02 mechanism.
5. **No notion of "sum of observations"** — the 10.9D corroboration requires `statementEvidence.length === 1`. A legitimate second observation of the same balance changes the decision arbitrarily.
6. **One representation of quantity** preserved, but effective/confirmed/unresolved/closed quantities are now derived projections in `reconcileLots` (`effectiveQuantities`, `allocations`, `issues`). Consumers that do not go through that result (e.g. `lotNotice` wording, `statementPreview` raw rows) can disagree. The summary and raw fields coexist on the same row with the derived view.
7. **Simple broker detection → structural `structuredZ`/`structuredG` gates** which depend on exact field sets; the fields that make a statement "structured" changed across stages (e.g. `openQuantity`, `previousClose`, `openValue` added), so structured detection is brittle to header variants like H01.

## Where corrections were local rather than central

- Stage 2's `summarisedBy` compares Scrip Level against Trade Level "symmetric by ISIN" (statementImport.ts line 495 skip of open summary checks).
- 10.9G Stage 2 enrichment (lines 557-571 of positions.ts) adds `statementControl` only when `row.statementControl && !previous.statementControl && ...` — a local patch to one collision case.
- Corroboration (lines 450-469) requires `evidence?.length === 1` — a local guard for "duplicate opening evidence", not a general evidence merge.
- Compact sale aliases were added as a list (`"sellvalue", "salesvalue", …`) rather than as a semantic rule. Each new morphology is a new patch.
- `findDuplicateImports` enrichment copies `statementControl` from an incoming duplicate but does not merge `statementEvidence` or recompute the reconciliation.
- The `lotNotice` in `Index.tsx` is conditional on `lotIssues.length` without checking whether the issue is a pending review.

## Multiple import paths using different rules

Yes. In one codebase:

- `csvImport.ts parseEntries` (template route): validates `REQUIRED_FIELDS`, maps columns by `template` names, applies `classifyTransactionStatus`, rejects exit details without a Status column, etc. It has no statement features and its own `ambiguous` header rejection.
- `statementImport.ts parseStatementSheets`/`statementPreview`: structural broker detection, `lotsFromSheet`, `statementBasis`, evidence, quarantine.
- `ImportTradesDialog.tsx` chooses template vs statement by `classifyLayout`.
- `positions.ts findDuplicateImports` and `reconcileLots` operate on both routes' outputs.
- INDmoney sync (`syncPlan.ts`) has its own FIFO (`fifo.ts`) and holdings merge, independent of the statement importer.
- `valuation.ts` computes totals from rows, while `ExportPortfolio.tsx` and `pnlCharts.ts` recompute values independently.

## Multiple components calculating financial values independently

- `valuation.realisedPnlInr` (Dashboard/TradeHistory/analytics/export) vs `sampleData.calcProfitLoss` (History, Analytics) vs `fifo.deriveClosedLots/aggregateClosedLots` (INDmoney sync) vs `positions.reconcileLots` effective quantities.
- `ExportPortfolio.tsx` lines 92-99 has its own `investedOf`/`plOf` (price − entry) × quantity separate from `valuation.pricePnlInr`.
- `PortfolioCharts.tsx` uses `calcInvestedValue`/`calcFinalValue`.
- `statementImport` derives unit prices and P&L inside the parser, then `valuation` derives them again.

## Duplicate filtering and summary reconciliation share state incorrectly

Confirmed. `findDuplicateImports` uses `recordKey` built from `FillRef`/date/price/cost/status etc. and stores `seenByFill` / `seenWithoutFill` maps; `statementControl`, `statementEvidence`, and `statementFingerprint` are not in `recordKey`. `reconcileLots` uses the same `recordKey` to decide duplicates and separately re-reads `statementEvidence` to decide corroboration. Because `statementEvidence` is not in the key, a duplicate summary is skipped on admission while the evidence array that drives corroboration is never merged. The two functions share the row state but not a coherent evidence model.

## Does import order affect the canonical financial model?

Yes, on the summary path (H02) and through the record-key suffix in `findDuplicateImports` (`statementControl` enrichment is conditional on an absent field in the previous row). The model is append + filter, not a commutative merge. The `Index.tsx` write path (`setStocks([...(filtered.updatedStored ?? current.stocks), ...filtered.accepted])`) persists whatever survived each step. Stage 3's 144-unit flip is a concrete consequence.

## Does the current application have one authoritative transaction representation?

No. The authoritative representation is `PortfolioStock`, which is:

- a mutable snapshot row,
- not an immutable transaction,
- with optional provenance fields,
- whose counted status is a projection of `reconcileLots`,
- and whose economics are re-derived by several consumers.

There is no single record that says "this is transaction T, its identity is I, its evidence is E, its counted effect is C". The closest is `reconcileLots` output, but it has no persistence and is recomputed from whatever rows survived admission.

## Reusable design principles (not copied code)

1. An explicit typed canonical header registry with a closed-world rule: any sale-side token that is not recognised blocks admission rather than degrading to a purchase.
2. Separate identity (what is this event), evidence (what observations support it), and projection (how much quantity/cost/value does it contribute); do not derive deduplication from projection fields alone.
3. Keep an append-only evidence ledger, and let counting be a pure function of the evidence set, independent of arrival order.
4. One counted projection object consumed by every surface (Dashboard, Holdings, Analytics, Exports); raw rows are evidence only.
5. Reconciliation status as a first-class value (calculated vs reported; corroborated vs unresolved) rather than implicit array lengths.
6. A permanent independent oracle fixture that exercises order, duplicates, contradictions and reloads.

## Limits

- The 7388ae7 code base is not restored; the investigation reconstructs its behaviour from `git show` and the Stage 1 historical evidence (which contains blob hashes and reported metrics). No assertion is made that 7388ae7 was financially complete: its own known defects (all 509 lots classified closed; Groww scrip suppression losing 144 units when detail missing) are documented in the same Stage 1 report.
- The original workbooks are present with matching SHA-256; they are not committed to the repository. The sanitized fixtures live outside the repo and are read-only in this investigation.
