# Phase 10.9H Stage 1 — Independent financial architecture investigation

**Mode:** read-only. **Repository:** `E:/workspace/ZenFolio-V2-Release`. **Branch:** `release/zenfolio-c2`. **HEAD:** `d884a58729435e906b24c9399b264dc665ff2c46` (matches expected). No source, test, dependency, configuration, fixture, specification, production data or deployment was touched. All new files are under `docs/audits/phase10.9h-stage1/`.

## 1. Executive summary

Four Stage 3 findings were reproduced and traced to their first wrong decision:

- **H01** — `SaleProceeds` (and a wider family of unregistered compact sale headers) is turned into an open acquisition because the header alias table does not list it and the ambiguity guard is word-boundary based.
- **H02** — the 144-unit HEROMOTORS opening flips between confirmed and unresolved depending on import order because evidence is stored on mutable rows, deduplicated by a key that omits the evidence, and corroborated by a `length === 1` test.
- **H03** — a broker-reported realised P&L that contradicts the row's own prices is admitted whenever the Buy Value column is absent, because the consistency check runs on raw columns before cost is derived.
- **H04** — the Dashboard KPI row shifts down by one grid row (~548–568 px) whenever a lot notice renders, because the notice auto-places into the row where the overview rail is pinned.

The shared cause is architectural: there is no single authoritative financial pipeline. A broker row is interpreted in stages (`headerSchema` → `statementImport` → `statementPreview` → `findDuplicateImports` → `reconcileLots` → each consumer), with an append-and-filter mutable snapshot instead of an evidence ledger, and with several independent arithmetic functions. Each prior remediation patched a guard; the next input shape escaped it.

The historical implementation at `7388ae7` had one parser with one embedded alias dictionary, closure inferred from any sale column, and no reconciliation layer. Later phases split the interpretation into many layers and added evidence fields onto `PortfolioStock`, but kept a partial dedupe key and a scalar corroboration rule. That transition is where the recurrence begins.

## 2. Repository preservation

- Branch, HEAD and empty staging verified.
- 69 modified tracked paths (identical to the Stage 3 snapshot), 99 untracked entries / 2,930 untracked files before this stage, 3,435 Git-visible files.
- All 3,435 files recorded by the Stage 3 checkpoint retain identical SHA-256.
- 117 Stage 2 artifacts and 121 Stage 3 artifact files present; all 3,435 unchanged hashes verified.
- Protected sanitized fixtures (4 files) and both original Groww/Zerodha workbooks verified by SHA-256.
- 11 of 12 historical archive hashes match the 10.9A inventory; one pre-existing discrepancy (`stage2.patch` in `E:/Projects/Zen-Stock-Folio/assistzf-b1-patch-backup`) does not match the inventory's expected hash but matches its own sibling manifest — disclosed, not repaired, not caused by this stage.
- All temporary probe test files were removed. Detailed records: `repository-checkpoint.json`, `repository-preservation.json`.

## 3. Root cause for H01–H04

| Finding | First wrong decision | File / function | Expected vs observed |
|---|---|---|---|
| H01 | `fieldFor("saleproceeds") === undefined`; whole-word guard misses joined token | `src/lib/portfolio/headerSchema.ts` lines 90–98, 126–132, 158, 183–185 | expected closed sale 3 @ 83 → exit 97, proceeds 291, profit 42; observed Active 3 @ 83, no exit, value discarded |
| H02 | `recordKey` omits `statementControl`/`statementEvidence`; corroboration needs `statementEvidence.length === 1` | `src/lib/portfolio/positions.ts` lines 180–199, 499–573, 450–469; `statementImport.ts` 640–680, 755–771 | expected one 144-unit balance, 0 unresolved for either order; observed 0 or 144 unresolved depending on arrival |
| H03 | gross-realised check requires raw `buyValue`; skipped when only Buy Price exists; no status stored | `src/lib/statementImport.ts` 342–362; `valuation.ts` 399; `ExportPortfolio.tsx` 176–180 | expected explicit reconciliation status; observed 999 stored next to calculated 42 with no flag |
| H04 | `lotNotice` auto-placed into pinned rail row 2 pushes KPI row to row 3 | `src/pages/Index.tsx` 955–958, 668–691; `src/styles/c2.css` 87–95 | expected KPI top ≈152 on notice state; observed 700 (probe) / 610 offset (Stage 3) |

Evidence: `h01-*`, `h02-*`, `h03-*`, `h04-*`, `geometry-probe.json`.

## 4. Historical architecture findings

At `7388ae7`: single 781-line `statementImport.ts` with embedded aliases, closure from any sale column, `summarisedBy` skipping the Scrip summary, `positions.ts` as build/presentation only (no `reconcileLots`), no evidence fields. Ten phases later the parser is split into `headerSchema`, `statementImport`, `positions.findDuplicateImports/reconcileLots`, `statementPreview`, and consumers; the evidence model is row-embedded; and the alias list remains a positive allow-list. Details: `historical-architecture-comparison.md`, `financial-regression-timeline.json`.

## 5. Canonical financial architecture recommendation

One typed **Observation** per imported row with original header/value traceability; a closed-world sale-side classifier; an explicit identity independent of projection; an append-only evidence ledger; one pure deterministic projection producing a single `CountedModel` (original/closed/effective/unresolved/confirmed quantities, cost, value, reported and calculated P&L, reconciliation status); and every surface/export consuming that model. Proposal: `canonical-financial-contract-proposal.md`, `financial-data-flow.mmd`, `canonical-financial-architecture-assessment.md`.

## 6. Permanent regression fixture proposal

A frozen fixture folder with independent oracle (not importing production financial code), 25 scenarios covering original references, complete/incomplete, 144-unit opening, nine-unit sale, SaleProceeds, all aliases, duplicates, conflicts, contradictory P&L, missing dates, unknown cost, partial/complete/over-closure, repeats, reversed orders, reloads and all four export formats. Proposal: `permanent-financial-fixture-proposal.md`, `financial-oracle-contract.json`.

## 7. Proposed source-file allowlist

See `authorized-path-proposal.json`. Summary:
- A: `headerSchema.ts`, `csvImport.ts`, `statementImport.ts`, `ImportTradesDialog.tsx` (+ tests).
- B: `positions.ts`, `statementImport.ts`, `Index.tsx`, `sampleData.ts`, `parseSnapshot.ts` (+ conditional `firestorePortfolioStore.ts`, tests).
- C: `statementImport.ts`, `valuation.ts`, `ExportPortfolio.tsx`, `sampleData.ts` (+ tests).
- D: `Index.tsx`, `c2.css` (+ `Index.test.tsx`).
Protected paths (historical audits, fixtures, originals, openspec, functions/api, Firebase config, credentials, package files) are listed as not to modify.

## 8. Prioritized remediation sequence

1. **A** — canonical header and transaction classification (highest financial risk).
2. **B** — evidence-preserving deterministic reconciliation (depends on A's classifier; together with A and C should share the canonical contract).
3. **C** — realised P&L economic validation (depends on A/B).
4. **D** — Dashboard geometry correction (independent, low financial risk).

No workstream was started. Sequence and acceptance criteria: `phase109h-remediation-proposal.md`.

## 9. Remaining uncertainties

- Exact pixel delta for H04 (548 in this probe vs 568 in Stage 3) depends on probe data state; mechanism confirmed in both.
- Whether the owner prefers quarantine or mapping for unregistered sale-side headers (proposal prefers closed-world quarantine with a curated registry).
- Whether evidence persistence needs a schema extension or deterministic reconstruction for all cases.
- Pre-existing archive inventory hash discrepancy for `stage2.patch` (not created or repaired here).
- Production Firebase config and real production persistence remain unverifiable; financial logic is fully verifiable without them (`firebase-dependency-assessment.md`).

## 10. Preservation confirmation

HEAD, branch and staging unchanged; all pre-existing hashes identical; only new files under `docs/audits/phase10.9h-stage1/` were created; no commit, push, merge, deployment, Stage 2 or Phase 10.10 action was taken. Owner review is required before any implementation.

## Deliverables in this folder

`INVESTIGATION-REPORT.md`, `repository-checkpoint.json`, `repository-preservation.json`, `historical-architecture-comparison.md`, `financial-regression-timeline.json`, `h01-saleproceeds-root-cause.json`, `h01-header-classification-map.json`, `h01-data-flow.md`, `h02-summary-evidence-root-cause.json`, `h02-import-order-analysis.json`, `h02-evidence-lifecycle.md`, `h03-realised-pnl-root-cause.json`, `h03-economic-reconciliation.md`, `h04-dashboard-regression.json`, `h04-visual-comparison.md`, `canonical-financial-architecture-assessment.md`, `financial-data-flow.mmd`, `canonical-financial-contract-proposal.md`, `permanent-financial-fixture-proposal.md`, `financial-oracle-contract.json`, `firebase-dependency-assessment.md`, `phase109h-remediation-proposal.md`, `authorized-path-proposal.json`, `remaining-blockers.json`, `final-investigation-verdict.json`, and the reproducible geometry probe (`geometry-probe.cjs`, `geometry-probe.json`).
