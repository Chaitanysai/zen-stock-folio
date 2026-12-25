# Phase 10.7A — Legacy Integration Recovery & Financial Architecture Investigation

**Status:** READ-ONLY INVESTIGATION COMPLETE — **No application source or test files modified. No implementation started.**  
**Repository:** `E:/workspace/ZenFolio-V2-Release` · Branch: `release/zenfolio-c2` · HEAD: `d884a58729435e906b24c9399b264dc665ff2c46` (with pre-existing uncommitted Phase 9/10/10.5 working-tree changes)  
**Defect Baseline:** [Phase 10.6 Independent Acceptance Audit](../phase10.6/INDEPENDENT-ACCEPTANCE.md) (`F106-01`, `F106-02`, `F106-03`)

Supporting evidence:
[legacy-source-inventory.json](legacy-source-inventory.json) ·
[git-history-analysis.md](git-history-analysis.md) ·
[component-comparison.json](component-comparison.json) ·
[transaction-model-comparison.json](transaction-model-comparison.json) ·
[date-normalization-comparison.json](date-normalization-comparison.json) ·
[status-normalization-comparison.json](status-normalization-comparison.json) ·
[reconciliation-algorithm-comparison.json](reconciliation-algorithm-comparison.json) ·
[financial-invariants-comparison.json](financial-invariants-comparison.json) ·
[f106-reproduction.json](f106-reproduction.json) ·
[legacy-v2-results.json](legacy-v2-results.json) ·
[recovery-recommendations.json](recovery-recommendations.json) ·
[repository-preservation.json](repository-preservation.json) ·
[remaining-unknowns.json](remaining-unknowns.json)

---

## A. Executive findings

1. **The previous working implementation was located and executed read-only.** It lives in Git commit `cdd1f44a1bd8fb4699920425a70f873f953f5c64` (the pre-C2 `origin/main` lineage, `2026-11-01` → `2026-12-19`, in `E:/workspace/ZenFolio-Integration.git`). The sibling `E:/Projects/Zen-Stock-Folio/app` repo (`feat/indmoney-sync`, `16cd88e`) predates `positions.ts`, `statementImport.ts`, and `brokerImport.ts`.
2. **It was NOT a hidden flawless reconciliation engine — blindly restoring it would make financial accuracy worse.** Legacy `cdd1f44` `src/lib/portfolio/positions.ts` (869 lines) **did not reconcile sales against openings, did not deduplicate stored rows, and did not validate statuses**. Running the exact same fixtures against legacy `cdd1f44` overstated `HEROMOTORS` by **₹1,200** (₹2,400 vs ₹1,200), `JPL` by **₹480** (₹1,200 vs ₹720), `TWIN` by **₹2,400**, undated Zerodha `RELIANCE` by **₹1,200**, and `stored.json` `BROKEN` (`VOID`) to **₹2,400 MV / +₹240 realised**.
3. **All three Phase 10.6 P1 defects originate in inherited `21a9251` (`2026-11-01`) upstream input code that Phase 10.5 never touched** — amplified by V2's stronger reconciliation engine and reversed import routing:
   - **F106-01:** `ImportTradesDialog.tsx:82` (`sheet_to_json` without `defval: ""`) + `csvImport.ts:103` (`Object.keys(data[0])`) — identical bug in `21a9251` and `cdd1f44`, newly exposed because V2 switched `ImportTradesDialog` from statement-first to template-first routing.
   - **F106-02:** `csvImport.ts:170` → `manual.ts:55-57` fabricates today's local date (`24 Dec 2026`) — identical bug in `21a9251` and `cdd1f44`, newly amplified because V2 `positions.ts:288` treats matching non-empty `entryDate` values as closure proof with **no chronology check** (`exitDate >= entryDate`).
   - **F106-03:** `csvImport.ts:69-75` (`parseStatus` defaults unknown text to `"Active"`) + `parseSnapshot.ts:11-26` (spreads `...row` unvalidated) + binary `status === "Active"` / `!== "Active"` checks across `positions.ts` and UI — gap existed in `cdd1f44`, newly amplified because V2 subtracts linked non-`Active` rows from opening quantities.
4. **What genuinely WAS lost in the C2 transition (`b37a98a`, `2026-12-22`):** promoting orphan commit `f714ed3` / `adc0233` deleted 1,788 lines across `positions.ts` and `statementImport.ts` plus `brokerImport.ts` (138 lines), reverted `entryDate?: string` to required `string`, reverted `entryPrice: number | null` to `number`, dropped the `"Sold"` status (closed with unknown P&L), dropped `statementFingerprint` / `statementPnl` discrepancy checks, and dropped `parseSnapshot.ts`'s `asCost`/`asText`/`SOURCES` checks.
5. **Recommended strategy:** **Do NOT roll back to `cdd1f44`.** Retain V2's reconciliation engine (`positions.ts`), valuation (`valuation.ts`), dual-mode export (`ExportPortfolio.tsx`), and live broker merge (`brokers/merge.ts`), and fix the **three upstream contracts** (`ImportTradesDialog` + `csvImport.ts`, `manual.ts` date separation + `positions.ts` chronology guard, and strict status validation across `csvImport.ts`, `parseSnapshot.ts`, `positions.ts`, and binary UI consumers) while selectively adapting the genuinely valuable lost legacy features (`entryDate?`, `"Sold"`, `statementPnl` discrepancy check, optional `brokerImport.ts` replacement).

---

## B. Legacy implementation inventory

Full inventory in [legacy-source-inventory.json](legacy-source-inventory.json) and commit trace in [git-history-analysis.md](git-history-analysis.md).

| Lineage | Location / Commit | Key Financial Files | Contains `positions.ts` / `statementImport.ts`? |
|---|---|---|---|
| **INDmoney sync branch** | `E:/Projects/Zen-Stock-Folio/app` (`feat/indmoney-sync`, `16cd88e`) | `csvImport.ts`, `manual.ts`, `fifo.ts`, `syncPlan.ts`, `calculations.ts`, `parseSnapshot.ts` | No |
| **Pre-C2 `origin/main` (previous working app)** | `ZenFolio-Integration.git` (`21a9251` → `cdd1f44`, 2 Nov – 19 Dec 2026) | `positions.ts` (869), `statementImport.ts` (878), `brokerImport.ts` (138), `csvImport.ts` (196), `manual.ts` (73), `fifo.ts` (148), `syncPlan.ts` (500), `parseSnapshot.ts` (118), `ExportPortfolio.tsx` (117), `ImportTradesDialog.tsx` (664) | **Yes** (extracted read-only & executed) |
| **Orphan C2 / V2 Release** | `f714ed3` → `adc0233` → `b37a98a` → `d884a58` | `b37a98a` deleted `positions.ts`, `statementImport.ts`, `brokerImport.ts`, `importTrades.ts`; kept `csvImport.ts`, `manual.ts`, `fifo.ts`, `syncPlan.ts` | Deleted in `b37a98a` |
| **Current Working Tree** | `E:/workspace/ZenFolio-V2-Release` (uncommitted Phase 9/10/10.5) | New `positions.ts` (422), rewritten `statementImport.ts` (701), `brokers/merge.ts` (212), dual-mode `ExportPortfolio.tsx` (254), template-first `ImportTradesDialog.tsx` (289), modified `parseSnapshot.ts` (86), untouched `csvImport.ts`/`manual.ts` | Rebuilt differently; `brokerImport.ts` absent |

Also inspected `E:/Projects/Zen-Stock-Folio/worktrees/` (25 worktrees), `_aw_old/`, `ZenFolio-V2*`, `zen-stock-folio-phase1-acceptance/`, and `Stock-Tracker/`. No separate reconciliation engine older than `21a9251` (`2026-11-01`) was found.

---

## C. Component comparison

Full 11-component comparison in [component-comparison.json](component-comparison.json). Key highlights:

| Component | Legacy (`cdd1f44`) | Current V2 | Verdict |
|---|---|---|---|
| **Statement importer** | Statement-first matrix (`defval:""`), `nseIsinMap.json`, `"Sold"`, `statementFingerprint`, `statementPnl`, loose `Date.parse` | Template-first dialog → rewritten `statementImport.ts` with `tradeId`/`orderId`, `equityListings.json`, ISO dates, `sellDate < buyDate` check | **ADAPT** |
| **Template CSV normalizer** | `csvImport.ts` (`Object.keys(data[0])`, `parseStatus`→`"Active"`, blank date→`manual.ts`) | Byte-identical logic | **REIMPLEMENT** |
| **Manual builder** | `manual.ts:55-57` defaults blank `entryDate` to today (`en-IN`) | Identical fallback (1-line regex import refactor) | **ADAPT** |
| **Transaction identity** | Content `statementFingerprint` + order-dependent `#occurrence`; `statementKey` | `tradeId`/`orderId`/`statementId`/`lotId`/`parentLotId` + normalized `recordKey` | **ADAPT** |
| **Date handling** | `entryDate?: string` (absent in statementImport); `asText` in `parseSnapshot`; `manual.ts`/`syncPlan.ts`/`calcHoldingDays` fabricate today | `statementImport`/`brokers/merge` preserve `""`; `sampleData.ts` reverted to required `string`; `manual.ts`/`syncPlan.ts`/`calcHoldingDays` still fabricate today | **ADAPT** |
| **Status handling** | 4-state (`Active`, `Sold Profit`, `Sold Loss`, `Sold`); no runtime validation | 3-state (dropped `Sold`); no runtime validation; binary `!== "Active"` everywhere | **REIMPLEMENT** |
| **Lot reconciliation** | Simple `source:market:ticker` grouping; NO allocation, NO dedup, NO ambiguity check | Two-pass `reconcileLots` with `parentLotId`, exact-match, dedup, conflict & cross-account checks | **RETAIN V2** (harden upstream + chronology/tie-break) |
| **Partial sales** | Did not reduce remaining open quantity (`JPL` = 10 remaining) | `effectiveQuantities` (`JPL` = 6 remaining); `over-closed` & `ambiguous-overlap` guards | **RETAIN V2** |
| **Duplicate handling** | `planBrokerImport` full-source replacement + Groww summary skip; no stored-row dedup | `findDuplicateImports` + `reconcileLots` dedup + Groww summary skip; no replacement planner | **ADAPT** |
| **Financial valuation** | `hasKnownCost` (`entryPrice: null`), `cmp=0` unpriced, FX exclusion | `isCostKnown` (supports confirmed zero), `providerMarket`, `"Unknown"` currency, `priceKnown` | **RETAIN V2** |
| **Export generation** | Raw-only (11 CSV / 15 XLSX columns) | Dual-mode Reconciled/Raw, identical CSV/XLSX columns, conservation cols, F&O sheet | **RETAIN V2** |

---

## D. F106-01 analysis — Transaction-order-dependent valuation

- **Observed in V2 (reproduced in [f106-reproduction.json](f106-reproduction.json)):**
  - `opening-first.csv`: SheetJS `sheet_to_json(sheet, { raw: false })` at [ImportTradesDialog.tsx:82](../../../src/components/ImportTradesDialog.tsx#L82) omits empty `Entry Date`, `Exit Price`, `Exit Date` keys from `data[0]`. [csvImport.ts:103](../../../src/lib/portfolio/csvImport.ts#L103) reads headers strictly from `Object.keys(data[0])`, dropping Row 3's exit price `130` (`"Row 3: Missing exit price for closed trade NODATE"`). Only Row 2 (10 `Active`) parses. With the JPL=6 base account: **₹1,920 open value, ₹0 disputed, zero issues**.
  - `sale-first.csv`: Row 0 populates `Exit Price` and `Exit Date`, so both rows parse, `reconcileLots` flags `ambiguous-overlap`, and JPL=6 base yields **₹720 open value**.
  - **Shuffled 3-row probe (7 orders):** Only the 2 orders starting with the sale row parsed all 3 rows; all 5 others (`open` or `ALPHA` first) dropped the sale row and reported **₹1,800** instead of **₹600**.
  - **Dense control (`defval: ""`):** Same `opening-first.csv` parses both rows cleanly and produces `ambiguous-overlap` (₹0 NODATE open value, ₹120 realised).
  - **Partial-acceptance flaw:** `ImportTradesDialog` still allows accepting `parsed` (the opening) when `parseErrors` contains a failed sale row for the same ticker.
- **Comparison with legacy `cdd1f44`:** Legacy `ImportTradesDialog.tsx` avoided sparse-header divergence *only because* it called `parseStatementSheets` FIRST using `header: 1, raw: false, defval: ""` — NOT because `csvImport.ts` was safe. Calling legacy `csvImport.parseRows` directly produced the **exact same** 1-row error. Moreover, legacy `statementImport` lacked `"entry price"` and `"status"` aliases, so it emitted `entryPrice: null` and ignored `Status`.
- **Secondary V2 order sensitivity found:** In `reconcileLots`, pre-stored conflicting opening rows sharing a `tradeId` keep index 0 (`AB` vs `BA` probe), and `review.set` tie-breaks via lexicographical `kind < old.kind` (`positions.ts:231`).

---

## E. F106-02 analysis — Missing purchase dates become import dates

- **Exact defect path (reproduced):**
  1. [csvImport.ts:170](../../../src/lib/portfolio/csvImport.ts#L170) converts blank `Entry Date` to `undefined`.
  2. [manual.ts:55-57](../../../src/lib/portfolio/manual.ts#L55-L57) replaces falsy `entryDate` with `new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })` → **`"24 Dec 2026"`** on both rows.
  3. [positions.ts:288](../../../src/lib/portfolio/positions.ts#L288) treats matching non-empty `entryDate` strings as proof of unlinked exact-quantity closure, with **no chronology check**.
- **Conclusive proof via two isolated controls:**
  - Passing the exact same equal-quantity 10/10 rows with genuinely blank `entryDate: ""` to V2 `reconcileLots` yields **`ambiguous-overlap` and zero allocation**.
  - Passing the rows with fabricated `entryDate: "24 Dec 2026"` and `exitDate: "2026-01-04"` (354 days *earlier* than entry!) yields **`superseded` and allocation `[1, 0]`** — confirming `positions.ts:288` lacks a chronology guard (`exitDate >= entryDate`).
- **Comparison with legacy `cdd1f44`:** Legacy `statementImport.ts` preserved missing dates (omitting the `entryDate` key entirely) and `parseSnapshot.ts` stripped blank dates via `asText`. **However**, legacy `manual.ts` (and `syncPlan.ts:276` and `sampleData.ts:201` `calcHoldingDays`) had the **exact same today-date fallback**. It didn't cause false closures in `cdd1f44` only because legacy `buildPositions` had no date-based supersession logic. Also note: cross-day replay of an undated template CSV breaks idempotency because tomorrow's import generates a different `entryDate`.

---

## F. F106-03 analysis — Invalid `VOID` status becomes purchase or sale

- **Exact defect path (reproduced across 8 invalid statuses: `VOID`, `Cancelled`, `Canceled`, `Rejected`, `Reversed`, `Pending`, `Failed`, `""`):**
  1. **Import boundary:** [csvImport.ts:69-75](../../../src/lib/portfolio/csvImport.ts#L69-L75) `parseStatus` matches substrings (`profit`, `loss`, `sold`/`closed`/`exit`) and silently defaults everything else to **`"Active"`** (active purchase — ₹1,200 open / +₹200 unrealised for `BADSTATE`, zero errors; even `"not sold"` and `"profitless"` become `"Sold Profit"`!).
  2. **Storage boundary:** [parseSnapshot.ts:11-26](../../../src/lib/data/parseSnapshot.ts#L11-L26) spreads `...row` verbatim, retaining `"VOID"`.
  3. **Reconciliation & UI boundary:** [positions.ts](../../../src/lib/portfolio/positions.ts) lines `134, 179, 235, 242, 301, 373, 386` (and 12+ downstream modules listed in [status-normalization-comparison.json](status-normalization-comparison.json)) test strictly `status === "Active"` / `status !== "Active"`. Every non-`Active` value is executed as a **closed sale** — on `stored.json` `BROKEN`, `"VOID"` with `parentLotId: "P-JPL"` consumed 4 shares (leaving 6 active, ₹720) and booked **+₹120 realised**. `StatusBadge` and `positionHistory.ts` even render unknown non-`Active` statuses as `"Closed ↓"` / `"Sold · loss"`.
- **Comparison with legacy `cdd1f44`:** Legacy had a 4-state union (`"Active" | "Sold Profit" | "Sold Loss" | "Sold"`), where `"Sold"` meant closed with unknown P&L. `b37a98a` dropped `"Sold"`. Neither legacy nor V2 ever modeled `VOID`/`Cancelled`/`Rejected`/`Reversed` or validated `status` at runtime. In legacy `buildPositions`, `stored.json` `BROKEN` `"VOID"` also booked +₹120 realised (without reducing the opening quantity, giving ₹2,400 MV / +₹240 realised).

---

## G. Financial architecture differences

Full invariant matrix in [financial-invariants-comparison.json](financial-invariants-comparison.json).

- **Gained in V2 (preserve these):** Single-sale capacity, single-allocation enforcement, over-closure exclusion (no clamping), duplicate detection (`HEROMOTORS` ₹1,200 vs legacy ₹2,400), linked partial-sale reduction (`JPL` 6 vs legacy 10), ambiguous multi-lot protection (`TWIN` ₹0 confirmed vs legacy ₹2,400), undated Zerodha overlap protection, broker/account isolation (`connectionId`), `costKnown` confirmed-zero support, `priceKnown` flag, BSE/unknown-venue isolation, dual-mode CSV/XLSX export.
- **Lost in `b37a98a` C2 promotion (selectively restore/adapt):** Optional `entryDate?: string`, nullable cost type safety (or keep `costKnown`), `"Sold"` status for closed rows with unknown P&L, `statementPnl` discrepancy check (`statementDiscrepancies`), `parseSnapshot.ts` `asText` blank-date trimming & `SOURCES` (remember to include `"upstox"`!), and optional confirmed broker-source replacement (`planBrokerImport`).
- **Missing in BOTH legacy and V2:** Runtime status allowlist / quarantine state, CSV header discovery independent of row 0, blank-date preservation in `csvImport.ts`/`manual.ts`/`syncPlan.ts`/`calcHoldingDays`, chronology guard (`exitDate >= entryDate`) in `positions.ts:288`, `isCostKnown` enforcement in raw `sampleData.ts` helpers (`calcInvestedValue`, `calcProfitLoss`, `getTradeAnalytics`, `getSectorAllocation`).

---

## H. Recovery recommendations

Full matrix with dependencies, risks, and tests in [recovery-recommendations.json](recovery-recommendations.json):

- **RETAIN V2:** `src/lib/portfolio/positions.ts` (with targeted chronology/status/tie-break hardening), `src/lib/portfolio/valuation.ts`, `src/components/ExportPortfolio.tsx`, `src/lib/brokers/merge.ts` + `functions/api/brokers/*`.
- **ADAPT:** `src/lib/statementImport.ts` (restore optional `statementPnl`, `"Sold"` or equivalent, optional `statementFingerprint`), `src/lib/portfolio/manual.ts` (decouple import from UI today-default), `src/lib/data/parseSnapshot.ts` (restore `asText`, add non-destructive status validation, include `"upstox"`), `src/lib/portfolio/brokerImport.ts` (only if owner wants replacement mode), `src/data/sampleData.ts` (`calcHoldingDays` / `getTradeAnalytics` / `calcProfitLoss`), `src/lib/portfolio/syncPlan.ts` (`now` fallback).
- **REIMPLEMENT:** `src/lib/portfolio/csvImport.ts` (actual header row / union of keys, strict status parser without `"Active"` default, blank `entryDate` preservation), `src/components/ImportTradesDialog.tsx` (`defval: ""` or `header: 1` matrix parsing, prevent certifying openings when related sale rows fail to parse).

---

## I. Regression strategy (for Phase 10.7 after owner approval — NOT executed)

1. **Fix upstream contracts first** (smallest layer):
   - Parse template CSVs from `header: 1` matrix or `defval: ""` in `ImportTradesDialog.tsx` and read column headers independently of row 0 in `csvImport.ts`. Block or quarantine affected tickers when any row for that ticker fails to parse.
   - Preserve missing `entryDate` as absent/`""` on import (do not call `manual.ts` today-default from `csvImport.ts`). Add `exitDate >= entryDate` chronology validation and known-date provenance check before unlinked supersession in `positions.ts:288`.
   - Introduce a single shared `isValidPortfolioStatus()` / `classifyStatus()` helper (allowlist: `"Active"`, `"Sold Profit"`, `"Sold Loss"`, and `"Sold"` if restored). Reject or quarantine unsupported statuses in `csvImport.ts`, preserve them visibly as quarantined (never open or closed) in `parseSnapshot.ts`, `positions.ts`, `ExportPortfolio.tsx`, `PortfolioTable.tsx`, `positionHistory.ts`, `TradeHistory.tsx`, `pnlCharts.ts`, and `valuation.ts`.
2. **Harden minor `reconcileLots` tie-breaks** (deterministic non-order-dependent conflict priority and conflicting-opening handling).
3. **Preserve all Phase 9.2 frozen UI visuals** and existing Phase 10.5 passing suites (`HEROMOTORS`, `JPL`, `TWIN`, `RELIANCE`, `STALE`, `BASIS`, `COST`, `UPDATED`, F&O).
4. **Add regression tests** for all 12 scenarios in [legacy-v2-results.json](legacy-v2-results.json) plus inverted chronology, `"not sold"`/`"profitless"` status strings, cross-day undated replay, and `AB`/`BA` conflicting opening `tradeId`s.

---

## J. Repository preservation

Verified in [repository-preservation.json](repository-preservation.json):
- Branch stayed `release/zenfolio-c2`, HEAD stayed `d884a58729435e906b24c9399b264dc665ff2c46`, Git index empty.
- All 33 tracked/untracked financial source and test files matched their pre-investigation SHA-256 digests after report generation.
- Temporary extraction and Vite SSR comparison harness ran solely in `%TEMP%/zf107a/` (outside the repository).
- Only `docs/audits/phase10.7a/` was added. No prior audit files, application source, tests, dependencies, or Git history were modified.

---

## K. Owner decisions required before Phase 10.7 implementation

See [remaining-unknowns.json](remaining-unknowns.json) (`U01`–`U09`):

1. **Invalid CSV status policy (`U02`):** Reject rows with `VOID`/`Cancelled`/`Rejected`/`Reversed`/`Pending` at import with blocking errors, OR import them into an explicit quarantined review state?
2. **Partial CSV error handling (`U03`):** Block the entire file if any row fails to parse, OR allow unrelated valid tickers while blocking any ticker that has a failed row?
3. **Blank `entryDate` in manual Add Trade dialog (`U04`) and INDmoney `syncPlan` (`U05`):** Keep today's date as explicit pre-filled UI default (separate from CSV unknown), OR leave blank/unknown everywhere?
4. **Closed-with-unknown-P&L status (`U09`):** Restore legacy 4th status `"Sold"` (alongside a quarantine/invalid check), OR introduce explicit orthogonal `direction` + `lifecycle` fields on `PortfolioStock`?
5. **Broker statement import mode (`U06`):** Keep append-and-dedup (`findDuplicateImports`), OR restore legacy confirmed full-source replacement (`planBrokerImport`)?
6. **Legacy baseline confirmation (`U08`):** Confirm that `origin/main` `cdd1f44` (`2026-11-01` → `2026-12-19`) is the previous implementation referenced, or provide any external repo path if a separate one exists.

**STOP — awaiting explicit owner review and approval before modifying any application source or test file.**
