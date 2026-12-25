# Phase 10.7 — Transaction Ingestion & Legacy Integration Recovery Report

**Project:** ZenFolio V2  
**Branch:** `release/zenfolio-c2`  
**HEAD:** `d884a58729435e906b24c9399b264dc665ff2c46`  
**Historical comparison baseline:** `cdd1f44a1bd8fb4699920425a70f873f953f5c64`  
**Status:** Local engineering remediation complete (unstaged; no commit, push, merge, deployment, or acceptance score).

## 1. Executive Summary

Phase 10.7 remediated the three P1 upstream transaction-ingestion defects identified in Phase 10.6 (`F106-01`, `F106-02`, `F106-03`) by recovering reliable matrix-based parsing, date-preservation, and status-validation practices from the confirmed historical baseline (`cdd1f44`) while **retaining V2's stronger reconciliation, valuation, broker-merge, and export engines**.

All three defects now share a single dependency-free authoritative contract in `src/lib/portfolio/transactionContract.ts`.

| Defect | Before (Phase 10.6) | After (Phase 10.7 local) | Status |
|---|---|---|---|
| **F106-01** | `opening-first.csv`: 1 row imported, ₹1,920 open; `sale-first.csv`: 2 rows imported, ₹720 open | Both orders: 2 rows imported, identical records, ₹720 confirmed open, ₹240 realised (₹120 `JPL` + ₹120 `NODATE`), 6/6 permutations and sparse XLSX identical | REMEDIATED_LOCAL |
| **F106-02** | Blank `entryDate` defaulted to import day (`manual.ts` / `syncPlan.ts`); missing chronology check in `positions.ts` | Blank/missing dates remain unknown (`entryDate` omitted/`""`, `acquisitionDateKnown: false`); `importedAt` kept separate; inverted chronology (`exitDate < entryDate`) blocked | REMEDIATED_LOCAL |
| **F106-03** | `VOID`/Cancelled/Rejected/Reversed/Pending/Failed/blank coerced to `Active` in CSV import; `parseSnapshot` passed `VOID` through; downstream treated `!== "Active"` as closed sale | Exact token allowlist with orthogonal `Direction` and `Lifecycle`; invalid statuses blocked at CSV/statement import (with ticker isolation & partial-import confirmation) and quarantined as `invalid-status` in storage, reconciliation, history, charts, badges, and exports (`BROKEN` `VOID` yields ₹0 realised and leaves `BROKEN` qty 10 open) | REMEDIATED_LOCAL |

## 2. Historical Practices Recovered vs. V2 Components Retained

### Recovered / Reimplemented
- `src/lib/portfolio/csvImport.ts`: Matrix-based parsing (`parseMatrix`) reading headers solely from the first non-empty header row; union-header `parseRows`; prototype-safe `COLUMN_MAP` (`tradeId`, `orderId`, `lotId`, `parentLotId`, `statementId`, `isin`); duplicate-header conflict rejection; strict status allowlist & chronology checks; blocked-ticker isolation (`blockedTickers`, `eligibleIsolated`).
- `src/components/ImportTradesDialog.tsx`: `XLSX.utils.sheet_to_json(..., { header: 1, raw: true, defval: "", blankrows: true })`; explicit template vs. broker statement routing; separate `importedAt`; row-specific validation alerts; missing-date warning; explicit checkbox confirmation gate required before importing unrelated valid tickers when any ticker is blocked.

### Adapted
- `src/lib/statementImport.ts`: Reuses `transactionContract.ts`; validates optional `status` column (`VOID`, `Cancelled`, `Rejected`, `Reversed` skipped); rejects contradictory `Active` + sale columns and closed status without sale price; restores `statementPnl`; preserves `"Sold"` for flat/unknown-cost exits; preserves missing `buyDate` (`acquisitionDateKnown: false`).
- `src/lib/portfolio/manual.ts`: Removed today-date fallback; validates status allowlist, canonical ISO date parsing, and chronology; sets `acquisitionDateKnown`; keeps `importedAt` separate.
- `src/components/transactionForm.ts`, `src/components/AddTransactionDialog.tsx`, `src/components/EditTransactionDialog.tsx`: Visible editable default (`createDefaultForm()`) in Add Trade UI with `"Default: today (clear if unknown)."` helper; clearing date keeps it unknown and omits `fxAtCost`; Edit dialog preserves identity, validates status/chronology, supports `"Sold"`.
- `src/lib/data/parseSnapshot.ts`: Added `"upstox"` source; omits blank `entryDate` with `acquisitionDateKnown: false`; preserves invalid `status` verbatim and records `rawStatus`.
- `src/lib/portfolio/syncPlan.ts`: Leaves `entryDate: ""` and `acquisitionDateKnown: false` (with explicit warning) when INDmoney holdings lack a matching `BUY` fill instead of fabricating `formatTradeDate(now)`.
- `src/data/sampleData.ts`: Optional `entryDate?`, `"Sold"` status, `"upstox"` source, provenance fields (`acquisitionDateKnown?`, `importedAt?`, `rawStatus?`, `statementPnl?`, `statementFingerprint?`); `calcHoldingDays` returns `number | null` without `new Date()` fallback; `getTradeAnalytics` / `getSectorAllocation` gate on `isClosedPosition` / `isOpenPosition` and `isCostKnown`.

### Retained V2 Components
- `src/lib/portfolio/positions.ts` (minimal surgical additions only: Pass 1 quarantine of `invalid-status` and `invalid-chronology`, linked & unlinked chronology guards, `acquisitionDateKnown !== false` guard on unlinked supersession, deterministic `REVIEW_PRIORITY`, invalid-status conflict check in `findDuplicateImports`).
- `src/lib/portfolio/valuation.ts` (aligned to `isOpenPosition` / `isClosedPosition`).
- `src/components/ExportPortfolio.tsx` (aligned so invalid rows report `"Invalid status"` / `"No"` / `Unresolved Quantity`, never `"Historical sale"`).
- `src/lib/brokers/merge.ts` (unchanged).
- `functions/api/brokers/*` (unchanged).

### Downstream Status Contract Consumers Aligned
`pnlCharts.ts`, `summaryTiles.ts`, `calculations.ts`, `presentation.ts`, `financialIntegrity.ts`, `PnlCharts.tsx`, `PortfolioTable.tsx`, `positionHistory.ts`, `PositionHistoryTable.tsx`, `TradeHistory.tsx`, `PortfolioCharts.tsx`, `AIInsights.tsx`, `TradeAnalytics.tsx`, `DashboardStats.tsx`, `PortfolioHistoryPanel.tsx`, `StockNewsFeed.tsx`, `src/pages/Index.tsx`.

## 3. Verification Summary

| Check | Result |
|---|---|
| App TypeScript (`tsc -p tsconfig.app.json --noEmit`) | Exit `0` |
| Functions TypeScript (`tsc -p tsconfig.functions.json --noEmit`) | Exit `0` |
| ESLint (`npm run lint`) | Exit `0` |
| Integrated Vitest (`vitest run --maxWorkers=3`) | Exit `0` — `171` passed, `3` skipped (`2,035` passed, `27` emulator-gated skipped) |
| Firestore Rules Emulator (`npm run test:rules`) | Exit `0` — `22/22` passed |
| Migration Emulator (`npm run test:migration`) | Exit `0` — `4` passed, `1` skipped |
| Vite Config Tests (`node local/vite-config.test.mjs`) | Exit `0` — `18/18` passed |
| Production Build (synthetic non-secret env) | Exit `0` — `3,625` modules, `DEV_CHUNK_LEAK=False` |
| `npm audit --omit=dev` | Exit `0` — `0` runtime vulnerabilities |
| `npm audit` | Exit `1` — `2` pre-existing dev-only moderate findings |
| OpenSpec `phase107-transaction-ingestion --strict` | Exit `0` — valid |
| OpenSpec `--all --strict` | Exit `1` — `6` passed, `6` pre-existing historical failures (untouched) |
| Seeded Property Harness (`challenge107.mjs`, seed `1062412`) | Exit `0` — `990/990` runs passed, `0` conservation violations |
| Browser + Emulator Verification (4 scenarios) | Exit `0` — `opening-first`, `sale-first`, `template`, `stored`: `blocked 0`, `exceptions 0`, `reloadMatches: true`, `overflow: 0` |
| Independent CSV/XLSX Read-Back (`readback107.mjs`) | Exit `0` — `11/11` assertions passed (RFC 4180 CSV + raw ZIP/XML OOXML parser) |

Note: Bare `npm run build` without Firebase client env vars intentionally fails closed per `AGENTS.md` §1.

## 4. Phase 10.5 & Financial Regressions Preserved

Verified in `financial-regression.json` and `order-independence.json`:
- `custom.json`: confirmed value `₹2,580`, priced capital `₹1,748`, unrealised `₹472`, realised `₹1,190`, combined `₹1,662` (exact match to Phase 10.6).
- `phase10.5/browser-ledger.json`: confirmed value `₹5,570`, priced capital `₹3,600`, unrealised `₹770`, realised `₹1,320`, combined `₹2,090` (exact match to Phase 10.6).
- `HEROMOTORS` duplicate counted once, `JPL` partial (6 open / 4 sold), `JPL` complete closure (`superseded`), `OVER` (`over-closed`), `TWIN` (`ambiguous-overlap`), undated Zerodha `RELIANCE` (`ambiguous-overlap`), unknown cost/price exclusions, and F&O short (+324 / net +307), long (−324 / net −341), and unknown direction (`null`) all preserved.

## 5. Repository Preservation

Verified via `repository-preservation.json`:
- Branch `release/zenfolio-c2`, HEAD `d884a58729435e906b24c9399b264dc665ff2c46`, staged files: `0`.
- `220/220` recovered paths present; `2127/2127` baseline paths present.
- `2,655` files compared against `starting-state.json`; `39` pre-existing tracked files modified strictly within Phase 10.7 scope; `0` prior audit files or historical OpenSpec changes modified.
- New files: `src/lib/portfolio/transactionContract.ts`, `src/lib/portfolio/transactionContract.test.ts`, `src/components/ImportTradesDialog.test.tsx`, `openspec/changes/phase107-transaction-ingestion/*`, and `docs/audits/phase10.7/*`.

## 6. Remaining Blockers & Notes

See `remaining-blockers.json`. Key items:
1. 6 pre-existing historical OpenSpec failures remain owner-gated and untouched.
2. 2 pre-existing dev-only moderate `npm audit` findings (`@tailwindcss/typography`, `postcss-selector-parser`); `0` runtime vulnerabilities.
3. No real Upstox/Dhan statement fixtures exist in the repository to verify beyond alias preservation.
4. Pre-existing `.c2-overview` CSS grid quirk renders extra vertical space above KPI cards when `lotNotice` appears (matches `docs/audits/phase10.6/sale-first/dashboard.png`; left untouched under the CSS freeze).
5. 1 skipped test in `authImport.emulator.test.ts` (4 passed | 1 skipped), disclosed and not counted as passing.
6. Engineering completion does not constitute independent acceptance or release readiness.
