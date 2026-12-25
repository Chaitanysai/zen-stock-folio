# Phase 10.9H Stage 1 — remediation proposal (not implemented)

Proposal only. No source, test, dependency, configuration, fixture, specification or production data was changed by this investigation. Every proposed path is listed in `authorized-path-proposal.json`.

## Sequencing overview

| Rank | Workstream | Financial risk | Priority | Depends on |
|---:|---|---|---|---|
| 1 | A — Canonical header and transaction classification | Highest (silently turns a sale into an open acquisition: false exposure, lost proceeds) | P1 | none |
| 2 | B — Evidence-preserving deterministic reconciliation | Highest (same statements give different confirmed/unresolved quantities by import order) | P1 | A for clean shared classification, but can proceed with A's classifier in place |
| 3 | C — Realised P&L economic validation | Medium (reported value retained, calculated value used today; contradictions are silently admitted) | P2 | A (acquisition-cost derivation) and B (model shape) |
| 4 | D — Dashboard geometry correction | Low financial, high visual (conditional layout regression; no monetary effect) | P2 | independent |

A, B and C share one root: the financial meaning of an observation is derived in several places from partial row state. They should be implemented **through a shared canonical financial contract** (`canonical-financial-contract-proposal.md`), in the order A → B → C, because each layer's output is the next layer's input. D is independent and can run in parallel.

---

## Workstream A — Canonical header and transaction classification

**Confirmed root cause.** `src/lib/portfolio/headerSchema.ts` maintains a hand-curated alias allow-list; `normalizeHeaderCell` strips separators without splitting CamelCase; the ambiguity guard uses a word-boundary regex. `SaleProceeds` → `saleproceeds` is neither mapped nor flagged. `inspectsHeaders` and `fieldFor` then leave it as an unrecognised column; `statementImport.lotsFromSheet` sees no sale evidence and classifies the row Active.

**Evidence.**
- `h01-saleproceeds-root-cause.json`, `h01-header-classification-map.json`, `h01-data-flow.md`.
- Direct probes at HEAD: `SaleProceeds` → Active 3 @ 83, no error; `SaleValue` → Sold Profit exit 97; `NetSaleValue`/`GrossSaleValue`/`TotalSaleValue`/`SalePrice`/`SellingPrice` → Active.

**Files involved.**
- `src/lib/portfolio/headerSchema.ts` — `normalizeHeaderCell`, `ALIASES`/`addAliases`, `fieldFor`, `inspectHeaders`, `templateNames`, `statementOnly`.
- `src/lib/portfolio/csvImport.ts` — `classifyLayout`, `parseEntries` (template checks).
- `src/lib/statementImport.ts` — `detectHeaderRows`, `lotsFromSheet`, `parseStatementSheets` (`unsupported`/`schema.ambiguous` handling).
- `src/components/ImportTradesDialog.tsx` — `classifyLayout` branch, error display.
- Tests: `src/lib/statement109d.test.ts`, `src/lib/statementImport.test.ts`, `src/lib/portfolio/csvImport.test.ts`.

**Proposed changes (concept).**
1. Tokenising classifier: split CamelCase / digit boundaries and keep word separators for inspection while still producing the normalized key; classify every header into a semantic family (direction, buy-side quantity/price/value/amount/date, sell-side quantity/price/value/amount/proceeds, charges, identity, market/price, status, metadata).
2. Closed-world rule for sale-side tokens: any header whose family is a recognised disposal concept but whose exact token is not in the registry is emitted as `unsupported` and the row (or file) is quarantined; it never falls through to a purchase. Explicit `proceeds`, `net`, `gross`, `total`, `price`, `amount`, `value`, `quantity` semantic mapping; `net`/`total` variants follow a review-required or explicit contract, not a silent map.
3. Same classification for both routes: `statementOnly`/`templateNames` and the statement `NUMERIC_FIELDS` become projections of the same registry so a field means the same thing on both paths.
4. Preserve the original header text and the classification reason on the row (or in a rejection record) so an unmapped header is never invisible.

**Expected financial behaviour.** A row with a recognised sale-proceeds/value/price/quantity field is classified as a closed sale with derived exit price and realised P&L; a row with an unrecognised sale-side field is quarantined with a reason and creates no open exposure. Existing `SaleValue`/`SalesValue`/`SoldValue`/`SellValue` behaviour on both routes is retained.

**Regression tests.** The H01 matrix (all family members × statement and template routes × column order), plus the permanent fixture F-007/F-008/F-025.

**Protected components.** Emergency goldens for the 140/140 Groww ISIN groups, Zerodha aggregates, the four compact aliases, capitalisation/punctuation variants, notes exception; `workbookGuard`, charges, tolerances.

**Risks.** Rejecting a legitimate column previously silently ignored could block an import — mitigated by mapping legitimate synonyms with the explicit family registry and by an owner-approved alias list; template CSV compatibility must be checked with the existing sample.

**Dependencies.** None.

**Acceptance criteria.** SaleProceeds no longer creates an open position; every family member is either correctly mapped or quarantined; the H01 field family matrix passes; existing 10.9D–10.9G cases still pass; no source column is silently discarded.

---

## Workstream B — Evidence-preserving deterministic reconciliation

**Confirmed root cause.** Evidence lives on mutable `PortfolioStock` rows. `positions.recordKey` (lines 180–199) excludes `statementControl`, `statementEvidence`, `statementFingerprint`; `findDuplicateImports` skips duplicates by that key without merging evidence; `reconcileLots` corroboration requires `statementEvidence.length === 1` (line 452). Arrival order decides which copy survives → confirmed 346 with 0 unresolved or 0 confirmed plus 144 unresolved for one 144-unit balance.

**Evidence.**
- `h02-summary-evidence-root-cause.json`, `h02-import-order-analysis.json`, `h02-evidence-lifecycle.md`.
- Stage 3 `Z I C D` vs `Z D C I` table and `retry-ZDCI-Reconciled.csv` (one `summary-open-unresolved` HEROMOTORS 144 row) vs `fresh-ZCIC-Reconciled.csv` (zero).
- Direct probe outputs in `h02-import-order-analysis.json`.

**Files involved.**
- `src/lib/portfolio/positions.ts` — `recordKey`, `findDuplicateImports`, `reconcileLots`, corroboration pass (lines 450–469).
- `src/lib/statementImport.ts` — `parseStatementSheets` (summary emission lines 640–680), `statementPreview` (lines 755–771).
- `src/pages/Index.tsx` — `handlePortfolioImport` lines 487–511 (append + filter).
- `src/data/sampleData.ts` — `PortfolioStock` evidence fields (types).
- `src/lib/data/parseSnapshot.ts` — evidence field normalization.
- `src/lib/data/firestorePortfolioStore.ts` — snapshot shape.
- Tests: `src/lib/portfolio/positions.test.ts`, `src/lib/statementImport.test.ts`, `src/lib/statement109d.test.ts`, `src/lib/portfolio/syncPlan.test.ts` (if it reads snapshot shape).

**Proposed changes (concept).**
1. Separate identity from evidence: deduplication key is the scoped observation/evidence identity; `statementControl`, `statementEvidence` and section/form are part of the balance identity.
2. Merge observations for the same balance before deciding: union summary + trade-level evidence, compare multiplicity, corroborate only when observations agree; a corroborated summary is `summary-corroborated` (history, not counted), a summary without detail is `summary-unresolved` (counted zero), conflicting credible amounts are `QUARANTINED`.
3. Remove the `statementEvidence.length === 1` scalar guard; corroboration is a deterministic function of the full observation set for the balance.
4. Make admission idempotent and order-independent: repeated imports change nothing; enrichment merges evidence rather than being conditional on an absent control.
5. Persist/recompute a deterministic evidence summary so reload reproduces the same projection; handle legacy rows without evidence without inventing it.

**Expected financial behaviour.** For any import order, sheet order, row order or reload, identical statements yield the same confirmed/unresolved counts. In Stage 3's set, both orders yield 144 HEROMOTORS confirmed at 21,951.36 cost / 14,561.28 market with 0 unresolved. Incomplete detail alone yields 144 unresolved and zero confirmed.

**Regression tests.** The 15-case H02 matrix (A–O) in `h02-import-order-analysis.json`; all order permutations from Stage 3 (`Z I C D`, `Z D C I`, `I C`, `C I`, `D C I`, `C I D`, `I D C`, repeats); reload between imports; conflicting summaries; duplicate summaries; plus permanent fixture F-003/F-004/F-009/F-010/F-018/F-024.

**Protected components.** E02 price tolerance, E03 identity resolution, existing `reconcileLots` behaviour for the original 144/346/202 and nine-unit sale; persistence document shape compatibility for existing snapshots; `statement109d` protected regression tests.

**Risks.** Schema extension (`PortfolioStock` evidence fields / a new ledger) needs a backward-compatible read for old documents; an owner-approved schema decision (per project rule 6) may be required. Changing dedupe semantics could admit previously skipped rows; tests must prove no double count.

**Dependencies.** A (so that both evidence copies classify to the same canonical balance concept).

**Acceptance criteria.** H02 matrix all pass; all Stage 3 order permutations produce identical counts; no state has the same balance confirmed and unresolved; reload preserves the projection.

---

## Workstream C — Realised P&L economic validation

**Confirmed root cause.** The consistency check in `statementImport.ts` lines 342–362 compares raw `buyValue`/`sellValue` only; with Buy Price and no Buy Value the check is skipped, so reported `Realised P&L` 999 (or −999) is admitted next to derived cost 249 and proceeds 291. After admission nothing compares `statementPnl` with the calculated value.

**Evidence.**
- `h03-realised-pnl-root-cause.json`, `h03-economic-reconciliation.md`.
- Direct probe: without Buy Value → admitted; with Buy Value 249 → rejected (`gross realised P&L calculated 42, reported 999, difference 957`); 42.01/42.02/41.99 admitted.
- Stage 3: `challenge-conflict-Reconciled.csv` has `Reported realised P&L 999` and `Calculated realised P&L 42`.

**Files involved.**
- `src/lib/statementImport.ts` — derivation lines 365–370, checks lines 342–362, `statementPreview` lines 819–840.
- `src/lib/portfolio/valuation.ts` — `realisedPnlInr` (line 399).
- `src/components/ExportPortfolio.tsx` — export columns lines 176–180.
- `src/data/sampleData.ts` — `statementPnl` field and `PortfolioStock` type.
- Tests: `src/lib/statementImport.test.ts`, `src/lib/portfolio/valuation.test.ts`, `src/components/ExportPortfolio.test.tsx`.

**Proposed changes (concept).**
1. Run the gross-realised check after derivation whenever a sale value exists and an acquisition cost is derivable (from `buyPrice` or `buyValue`), not only when both raw columns exist.
2. Keep reported and calculated values separate and introduce a reconciliation status (`EQUAL | WITHIN_ROUNDING | MATERIAL_DIFFERENCE | NOT_COMPARABLE | NOT_APPLICABLE`) on the row and in exports.
3. Never rewrite `statementPnl`; never force calculated to equal reported; unknown stays unknown.
4. Do not change existing tolerances (0.011 / 0.005); do not allocate statement-level charges into row P&L.

**Expected financial behaviour.** 999 vs 42 becomes an explicit `MATERIAL_DIFFERENCE` (calculated 42 used in totals, reported 999 retained and shown); a row with missing side is `NOT_COMPARABLE`; consistent rows are `EQUAL`/`WITHIN_ROUNDING`.

**Regression tests.** The H03 variants (999, −999, 42.01, 42.02, 41.99; with and without Buy Value); export shows both columns and status; permanent fixture F-011.

**Protected components.** E02 tolerances, charges/adjustments, totals, `realisedPnlInr` arithmetic, existing export column names.

**Risks.** Changing admission behaviour could reject rows previously accepted; the proposal is to flag rather than reject, so the risk is low. Downstream consumers reading `statementPnl` must be checked.

**Dependencies.** A (derived acquisition cost), B (row model/evidence).

**Acceptance criteria.** Contradictory reported P&L never silently accepted; calculated value unchanged; reconciliation status present on row, review and both export formats; tolerances unchanged.

---

## Workstream D — Dashboard geometry correction

**Confirmed root cause.** `Index.tsx` line 957 renders `{lotNotice}` as an auto-placed grid child inside `.c2-overview`; `c2.css` lines 87–95 pin `.c2-overview-rail` to row 2 (`grid-column:2;grid-row:2`). The notice auto-places into row 2 column 1; the rail's height stretches that row; the KPI row (only `grid-column:1`) moves to row 3. The shift is absent when no lot issue exists.

**Evidence.**
- `h04-dashboard-regression.json`, `h04-visual-comparison.md`, `geometry-probe.json`.
- Stage 3 `persistence-independent-verification.json`: second coverage at 568, KPI row at 610.
- My probe: clean state KPI row top 152; any notice state second coverage at 658, KPI row 700.

**Files involved.**
- `src/pages/Index.tsx` — lines 955–958 (overview grid children), 668–691 (`lotNotice`).
- `src/styles/c2.css` — lines 87–95 (desktop grid), possibly rules around `.c2-coverage`.
- Owner review: approved Phase 9.2 screenshot is the acceptance reference.

**Proposed changes (concept).**
1. Place the coverage/notice lines in a defined grid cell (e.g. a wrapper with `grid-column:1 / -1` in row 1, or move `lotNotice` into the first row cell) so the rail stays in row 2 and the KPI row keeps its position.
2. Only render/point at pending review items; exclude `summary-corroborated` and `possible-duplicate` from the "Review them in Holdings" sentence when there is nothing to review.

**Expected financial behaviour.** None changes; presentation only.

**Regression tests.** DOM geometry probe at 1440×960 for clean and notice states; screenshot compare against `docs/screenshots/phase92/final/light-1440-overview.png`; mobile/320 check of the same render path; notice states for each `LotIssueKind`.

**Protected components.** Approved Phase 9.2 visual direction, the rail, the KPI cards, responsive breakpoints, all other typography/tokens.

**Risks.** Minimal; a CSS grid placement change in one media block. Ensure no change at <1320px (rail not pinned there).

**Dependencies.** None; can run in parallel.

**Acceptance criteria.** On a notice state the KPI row top returns to the approved reference (≈152 at 1440×960); the notice remains visible and accessible; no visual token/direction change.

---

## Shared implementation question

A, B and C **should share one canonical contract** rather than three independent patches, because each holds a slice of the same chain (header → observation → evidence → projection → arithmetic). Implementing them as separate local fixes is exactly what produced 10.4–10.9G. In practice the sequence is A (classifier produces a typed observation), B (evidence and projection consume it deterministically), C (reconciliation status and arithmetic live in the projection), with the permanent fixture (F-001…F-025) as the common acceptance gate. D is separate.

## Explicitly out of scope

- No source, test, config, fixture, dependency, specification, production data or deployment change in this stage.
- No Phase 10.9H Stage 2 or Phase 10.10 work.
- No change to tolerances, no forced equality of reported and calculated P&L, no placeholder Firebase credentials, no automatic data repair or historical re-import.
