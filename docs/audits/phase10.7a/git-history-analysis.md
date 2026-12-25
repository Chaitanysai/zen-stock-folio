# Git History Analysis — ZenFolio Financial & Import Lineage

## Summary

The repository history in `E:/workspace/ZenFolio-Integration.git` and `E:/Projects/Zen-Stock-Folio/app` reveals **three distinct lineages** that explain why some legacy behaviors survived intact while others were deleted, rewritten, or newly exposed:

1. **INDmoney Sync Branch (`feat/indmoney-sync`, `16cd88e`)** in `E:/Projects/Zen-Stock-Folio/app`
   - Never contained `src/lib/portfolio/positions.ts`, `src/lib/statementImport.ts`, or `src/lib/portfolio/brokerImport.ts`.
   - Ported onto `origin/main` as `21a9251` on `2026-11-01`.
   - **Origin of two current P1 defects:** `src/lib/portfolio/csvImport.ts` (`rawHeaders = Object.keys(data[0])` and `parseStatus` defaulting unknown values to `"Active"`) and `src/lib/portfolio/manual.ts` (`entryDate` falling back to `new Date().toLocaleDateString("en-IN", ...)`).

2. **Pre-C2 `origin/main` Lineage (`21a9251` → `cdd1f44`, `2026-11-01` to `2026-12-19`)**
   - `21a9251` (`2026-11-01`): `feat(broker): add read-only INDmoney sync and U.S. holdings` — introduced `csvImport.ts` (196), `fifo.ts` (148), `manual.ts` (73), `syncPlan.ts` (500), and `parseSnapshot.ts` (+75).
   - `becc8c9` (`2026-11-02`): `feat(import): share one CSV writer and import broker statements` — introduced `statementImport.ts` (600), `csv.ts` (31), `importTrades.ts` (9), and statement-first `ImportTradesDialog.tsx`.
   - `8ee7c85` (`2026-11-03`): `feat(dashboard): add daily P&L home and safe broker re-import` — introduced `brokerImport.ts` (138), upgraded `statementImport.ts` (deterministic non-date fingerprints, unknown cost as `null`, multi-block parsing, `"Sold"` status), and updated `parseSnapshot.ts` (`asCost`, `asText`, `asMarket`, `asCurrency`, `SOURCES`).
   - `1c0735e` (`2026-11-03`): `feat(portfolio): separate active holdings from complete portfolio history` — introduced canonical `positions.ts` (838 lines), `statementPnl`, `statementDiscrepancies()`, and `previewImportLifecycle()`. Design spec saved at `docs/superpowers/specs/2026-11-03-active-vs-historical-portfolio-design.md`.
   - `21eee7d` (`2026-11-03`): `fix(portfolio): label duplicate tickers by broker in P&L charts` (`positions.ts` +32/−3).
   - `2b50ee6` (`2026-11-03`): `fix(firestore): prune undefined snapshot fields before setDoc` (`parseSnapshot.ts`).
   - `7388ae7` (`2026-11-03`): `fix(portfolio): stop Groww imports duplicating holdings` (`statementImport.ts` +58/−7 skipping `Scrip Level` when `Trade Level` covers all instruments; `positions.ts` partial included in Active filter).
   - `b7e0daf` (`2026-11-03`): `feat(dashboard): list active holdings day change and fix U.S. unrealised FX` (`parseSnapshot.ts`).
   - `cdd1f44` (`2026-12-19`): Last commit on `origin/main` before C2 promotion (`PR #21` market calendar).

3. **Orphan C2 / V2 Release Lineage (`f714ed3` → `adc0233` → `b37a98a` → `d884a58` + uncommitted Phase 9/10/10.5)**
   - `f714ed3` (`2026-12-19`): **Orphan root commit** (zero Git parents) labeled `ZF-001: isolated source baseline with runtime locked`. Built from the earlier tree *without* `becc8c9`, `8ee7c85`, `1c0735e`, `21eee7d`, or `7388ae7` (`positions.ts`, `statementImport.ts`, `brokerImport.ts`, and `importTrades.ts` are absent from `f714ed3`).
   - `adc0233` (`integration/zenfolio-c2`): Integrated accepted C2 tree (`E:/workspace/ZenFolio-V2-Integration`).
   - `b37a98a` (`2026-12-22`): `release: promote accepted ZenFolio C2 application onto production lineage` — replaced `main` with `adc0233`, **deleting** `src/lib/portfolio/positions.ts` (869 lines), `src/lib/statementImport.ts` (878 lines), `src/lib/portfolio/brokerImport.ts` (138 lines), and `src/lib/importTrades.ts` (9 lines), reverting `src/data/sampleData.ts` (removed `entryDate?`, `entryPrice: number | null`, `"Sold"` status, `statementFingerprint`, `statementPnl`), and replacing `src/lib/data/parseSnapshot.ts`. `csvImport.ts`, `fifo.ts`, `manual.ts` (1-line regex import refactor), and `syncPlan.ts` (1-line `rowKey` update) survived intact.
   - `d884a58` (`HEAD` on `release/zenfolio-c2`): Controls/risk docs on top of `b37a98a`.
   - **Uncommitted working tree (Phases 9 / 10 / 10.5)**: Re-introduced a *new* 422-line lot-reconciliation `src/lib/portfolio/positions.ts`, a rewritten 701-line `src/lib/statementImport.ts`, dual-mode `src/components/ExportPortfolio.tsx`, `src/lib/brokers/merge.ts`, modified `src/lib/data/parseSnapshot.ts`, and template-first `src/components/ImportTradesDialog.tsx`. **Left `csvImport.ts` and `manual.ts` untouched.**

## Key Transition Classification

| Question | Finding | Evidence |
|---|---|---|
| Was the old algorithm intentionally replaced? | **No record of intentional replacement of `positions.ts`/`statementImport.ts` in `b37a98a`.** `b37a98a` promoted orphan C2 (`f714ed3`/`adc0233`), which never included the Nov 2–3 commits. Later uncommitted work rebuilt `positions.ts` for lot reconciliation (solving real flaws legacy `buildPositions` had). | `git log --parents f714ed3`, `git show --stat b37a98a` |
| Was the old algorithm partially ported? | **Yes** — uncommitted `statementImport.ts` retained multi-block parsing, alias normalization, and Groww `Scrip Level` skipping, while dropping `statementFingerprint`, `statementPnl`, `"Sold"` status, and `assignFingerprints`. `brokerImport.ts` was never ported. | `git diff` / side-by-side comparison of `cdd1f44` vs working tree |
| Were important validation rules omitted? | **Yes** — `b37a98a` dropped `entryDate?: string`, `entryPrice: number | null`, `"Sold"` status, and `parseSnapshot.ts`'s `asCost`/`asText`/`SOURCES` guards. Neither lineage ever had runtime `status` validation or `exitDate >= entryDate` chronology checks in `reconcileLots`. | `cdd1f44:src/data/sampleData.ts`, `cdd1f44:src/lib/data/parseSnapshot.ts` |
| Did the new architecture introduce additional edge cases? | **Yes** — (1) V2 `ImportTradesDialog.tsx` reversed detection to template-first on sparse SheetJS objects, directly exposing `csvImport.ts:103` (F106-01); (2) V2 `positions.ts:288` added date-equality supersession, amplifying `manual.ts:55-57`'s date fabrication into false closures (F106-02); (3) V2 `positions.ts` subtracts linked `status !== "Active"` rows from opening quantities, amplifying unvalidated `"VOID"` into balance corruption + realised P&L (F106-03). | `f106-reproduction.json`, `legacy-v2-results.json` |
| Do different components apply inconsistent financial rules? | **Yes** — `csvImport.parseStatus` maps `"VOID"` to `"Active"`, while `positions.ts` and UI tables map `"VOID"` to closed (and `StatusBadge` / `positionHistory.ts` display `"Closed ↓"` / `"Sold · loss"`). `statementImport.ts` and `brokers/merge.ts` preserve missing dates as `""`, while `manual.ts`/`csvImport.ts`/`syncPlan.ts`/`calcHoldingDays` fabricate today's date. | `status-normalization-comparison.json`, `date-normalization-comparison.json` |

## Note on Uncommitted Phase 10.5 Changes

Phase 10.5 (`docs/audits/phase10.5/REMEDIATION-REPORT.md`) updated only downstream reconciliation and presentation files (`src/lib/portfolio/positions.ts`, `src/pages/Index.tsx`, `src/components/ExportPortfolio.tsx`, `src/components/dashboard/PnlCharts.tsx`, and tests). It did **not** modify `src/lib/portfolio/csvImport.ts`, `src/lib/portfolio/manual.ts`, `src/lib/data/parseSnapshot.ts`, `src/components/ImportTradesDialog.tsx`, or `src/data/sampleData.ts`. Its tests passed because they entered via `statementImport.ts` (which preserves blank dates) or direct valid `PortfolioStock` fixtures.
