# Phase 10.1 — Financial Integrity & Release Readiness Remediation Report

**Project:** ZenFolio V2 (`E:/workspace/ZenFolio-V2-Release`)  
**Branch / HEAD:** `release/zenfolio-c2` @ `d884a58729435e906b24c9399b264dc665ff2c46`  
**Audit Reference:** [INDEPENDENT-ACCEPTANCE.md](../phase10/INDEPENDENT-ACCEPTANCE.md) (Phase 10 baseline: **FAIL · 77/100 · threshold 95**)  
**Authorization Scope:** Remediation, regression tests, local verification, and evidence documentation only. **No Git commit, push, merge, deployment, production data access, live broker operation, or release authorization was performed.**

> **Important Independence Note:** This report documents remediation work and local verification evidence. It does **not** self-award an independent acceptance score of 95/100 or authorize release. Independent reassessment and release preparation remain with the project owner.

---

## 1. Executive Summary & Mandatory Gate Status

| Mandatory Gate | Before (Phase 10) | After (Phase 10.1) | Status | Basis / Notes |
|---|---|---|---|---|
| Financial defects (F01–F07) | FAIL (6 P1, 1 P2 open) | Resolved + regression-tested | **PASS** | Unknown remains unknown; HEROMOTORS duplicate & JPL closure preserved; F01–F07 covered in Vitest + live browser import preview. |
| Dependency security (5 crit, 17 high) | FAIL (45 total: 5C/17H/22M/1L) | 2 total: 0C / 0H / 2M / 0L | **PASS** | All 5 critical & 17 high findings resolved. Remaining 2 moderate findings (`@tailwindcss/typography` → `postcss-selector-parser`) are build-time only; justified in §4. |
| S01 Workbook reader & S06 Logging | FAIL (S01 P1), Open (S06 P2) | `xlsx@0.20.3` + pre-parse guard + `redactString` | **PASS** | Pre-parse validation runs before `import("xlsx")` / `XLSX.read`; spoofed XLSX rejected live in browser; Groww XLSX & Zerodha CSV verified. |
| Dark-theme focus contrast (A01) | FAIL (2.05–2.20:1) | 4.64–5.20:1 (composited blue), 13.63–15.30:1 (halo) | **PASS** | Preserves approved `rgba(0, 96, 226, 0.7)` stroke with dark-only opaque `#E8EEF8` halo; verified rendered in light/dark Holdings & All positions + clipped scrollers. |
| Responsive, 200% zoom, keyboard nav | PASS (210 visits) | PASS (210 visits, 0 overflow, 0 errors) | **PASS** | 15 sections × 2 themes × (6 widths + 200% real Chrome zoom); `Tab`/`Shift+Tab`/`Escape` focus return confirmed; `refreshAnim: "none"` under reduced motion. |
| Visual preservation (Phase 9.2) | Approved baseline | Unchanged except authorized A01 halo | **PASS** | Fresh light/dark 1440×960 Dashboard, Holdings, and Export captures inspected against `docs/screenshots/phase92/final/`. No redesign or restyling performed. |
| TypeScript (`app` + `functions`) | PASS | Exit 0 / Exit 0 | **PASS** | `tsc -p tsconfig.app.json --noEmit` and `tsc -p tsconfig.functions.json --noEmit`. |
| ESLint | PASS | Exit 0 (0 warnings) | **PASS** | `npm run lint`. |
| Production build & dev-chunk gate | PASS (stale Browserslist) | Exit 0, 0 stale Browserslist, 0 QA hits | **PASS** | Vite `6.4.6`; log `.zf/p101-build.log`; `MarketCalendarQa` absent (`dev_chunk_hits=0`, `qa_content_hits=0`). Benign notices disclosed in §6. |
| Vite config tests | — | 18/18 passed | **PASS** | `node --test local/vite-config.test.mjs`. |
| Firestore rules emulator | PASS (22/22) | 22/22 passed, exit 0 | **PASS** | `.zf/7a-rules-FSbjsx/results.json`. |
| Migration emulator | 4 passed / 1 skipped | 4 passed / 1 skipped, exit 0 | **PASS*** | `.zf/7a-migration-8YecdR/results.json`. `*` 1 skip is the documented external Auth-emulator `importUsers` sign-in limitation (**X01**), not an app failure. |
| Integrated Vitest suite (E01) | FAIL (`PriceAlerts.test.tsx:76` timeout) | 169/169 passed (3 emulator files skipped), 1,950 passed / 0 failed / 27 skipped | **PASS** | Vitest `4.1.12`, `--maxWorkers=3`, 218.54s (`.zf/p101-tests-final.json`). Disjoint total across Vitest + rules + migration: **1,976 passed, 0 failed, 1 documented external skip (X01)**. |
| OpenSpec governance (G01) | FAIL (`v2-dashboard-restoration`) | All 3 changes valid (`--strict --no-interactive`) | **PASS** | Added capability delta specs under `openspec/changes/v2-dashboard-restoration/specs/`. |
| Repository preservation | PASS (220/220 verified; 164-path manifest absent) | Entry verified; 0 staged; only authorized Phase 10.1 edits | **PASS*** | `*` Historical `.zf/8a-vite-final-approved.json` (164-path exclusion manifest) remains absent and is **not** assumed recovered. |
| Independent reassessment (≥95/100) | 77/100 FAIL | Pending owner-authorized independent audit | **PENDING** | This report does not self-score. |
| External / owner-gated proofs (X01–X04) | Open | Partially mitigated (X04 CVD captures added) | **OPEN (External)** | Auth staging sign-in (X01), live broker credentials/licenses (X02), physical iOS/Android + screen readers (X03), full CVD/high-contrast certification (X04). |

**Unresolved P0/P1 remediation defects:** **0** (all Phase 10 P1 findings F01–F06, S01, E01, G01 are resolved and locally verified).

---

## 2. Original Defects, Root Causes, Fixes & Regression Tests

### 2.1 Financial Integrity (F01–F07)

| ID | Original Phase 10 Defect | Root Cause | Files Modified | Fix Implemented | Regression Tests Added / Updated | Result |
|---|---|---|---|---|---|---|
| **F01** (P1) | Removed broker holdings stayed active; empty complete responses bypassed reconciliation. | `mergeBrokerHoldings` appended/updated rows without reconciling absent account-scoped holdings; `Brokers.tsx` skipped merge on empty responses. | `src/lib/brokers/contracts.ts`, `src/lib/brokers/merge.ts`, `src/components/dashboard/Brokers.tsx`, `src/lib/portfolio/positions.ts`, `src/pages/Index.tsx` | Added `snapshotState?: "present" \| "missing_from_snapshot"` and `absentSinceSyncAt`; added optional `{ completeSnapshot, exchanges }` scope in `mergeBrokerHoldings` (defaults `completeSnapshot: true`); complete empty snapshots reconcile omitted lots without fabricating sales or erasing history; reappearing holdings clear `absentSinceSyncAt`; `positions.ts` excludes `"missing-from-snapshot"` from active/closed totals; `Brokers.tsx` passes `completeSnapshot = status === "ok" \|\| status === "empty"` and reports `missingCount` in toast. | `src/lib/brokers/merge.test.ts` (9/9 passed: complete, empty, partial, venue-scoped, reappear) | **PASS** |
| **F02** (P1) | Missing market prices silently became cost-based valuations; missing acquisition dates became sync date. | `merge.ts` defaulted `cmp` to `averagePrice` and `entryDate` to `syncedAt` on insert, and could overwrite price with cost on update. | `src/lib/brokers/contracts.ts`, `src/lib/brokers/merge.ts`, `functions/api/brokers/_lib/providers/{groww,upstox,zerodha}.ts`, `src/components/PortfolioTable.tsx`, `src/components/TradeHistory.tsx` | Added `priceKnown` / `lastPriceAsOf` / `acquisitionDateKnown` provenance. Missing `lastPrice` inserts `cmp: 0, priceKnown: false` (never copies cost); updates preserve last-known valid price. Missing `acquiredOn` inserts `entryDate: "", acquisitionDateKnown: false` (never copies `syncedAt`). Non-positive `lastPrice` omitted by adapters. UI displays `entryDate \|\| "—"`. | `src/lib/brokers/merge.test.ts` (missing mark & date cases); `functions/api/brokers/_lib/providers/groww.test.ts` (11/11 passed, incl. `ltp: 0`) | **PASS** |
| **F03** (P1) | Unknown acquisition costs encoded as `0` produced fabricated gains (`+₹1,200`) on Dashboard while History returned `null`. | Provider adapters emitted `averagePrice: 0` (and `?? 0` in positions); valuation treated `0` as known cost without a provenance flag. | `src/data/sampleData.ts`, `src/lib/brokers/contracts.ts`, `src/lib/brokers/merge.ts`, `functions/api/brokers/_lib/providers/{groww,upstox,zerodha}.ts`, `src/lib/portfolio/valuation.ts`, `src/components/history/{positionHistory.ts,PositionHistoryTable.tsx}`, `src/components/{ExportPortfolio,PortfolioTable,DashboardStats,AIInsights}.tsx`, `src/lib/portfolio/{pnlCharts,summaryTiles}.ts`, `functions/api/assistant/_lib/tools/portfolio.ts`, `src/pages/Index.tsx` | Added `costKnown?: boolean` and `isCostKnown(stock)`. Adapters emit `averagePrice: null, costKnown: false` when cost is missing/non-positive (preserving existing skip when `average_price` key absent in `fetchHoldings`). `resolveCost` keeps confirmed zero only when `costKnown: true`. `pricePnlInr`, `fxPnlInr`, `realisedPnlInr` return `null` when unknown. `portfolioTotals` tracks `costKnownCount`/`unknownCostCount`, keeps priced unknown-cost lots in `valueInr`/`pricedCount`, excludes them from `investedInr`/`pricePnlInr`/`fxPnlTotal`, and returns `null` when `unknownCostCount > 0 && costKnownCount === 0`. Exports leave Entry Price, Invested Value, and P&L blank with `Cost Status: Unknown`. Dashboard/charts/assistant handle nullable totals cleanly. | `src/lib/brokers/merge.test.ts` (unconfirmed vs confirmed zero), `functions/api/brokers/_lib/providers/groww.test.ts`, `src/lib/portfolio/valuation.test.ts` (44/44 passed), `src/components/ExportPortfolio.test.tsx` (4/4 passed), `src/pages/Index.test.tsx` (35/35 passed) | **PASS** |
| **F04** (P1) | Identical-economics fills with distinct `tradeId`s collapsed to one row; changed economics could bypass conflict checks. | Deduplication keyed purely on normalized economics without carrying `statementId` / `tradeId`. | `src/data/sampleData.ts`, `src/lib/statementImport.ts`, `src/lib/portfolio/positions.ts`, `src/pages/Index.tsx` | Added `tradeId`, `orderId`, `statementId` fields; added canonical statement aliases & extraction (clamped 120 chars). Keyed fill identity as `source\|market\|canonicalTicker\|statementId\|tradeId`. Distinct `tradeId`s remain separate; exact replays skip; changed economics reusing the same `tradeId` emit `"conflicting-revision"` and surface in `conflicts` toast. Legacy rows without `tradeId` retain HEROMOTORS duplicate and JPL superseded behavior. | `src/lib/portfolio/positions.test.ts` (14/14 passed), `src/lib/statementImport.test.ts` (6/6 passed), live browser `zerodha-csv-distinct-trade-ids-preview` (`pass: true`) | **PASS** |
| **F05** (P1) | Partial sale (`open 10` + `closed 4` on same purchase) left 10 active with no issue. | `reconcileLots` matched only equal-quantity open/closed copies. | `src/data/sampleData.ts`, `src/lib/portfolio/positions.ts`, `src/components/history/PositionHistoryTable.tsx`, `src/pages/Index.tsx` | Added `lotId`/`parentLotId`. Linked partial sales (`closed.parentLotId === open.lotId`) compute `effectiveQuantities` (remaining > 0), `"superseded"` (remaining === 0), or `"ambiguous-overlap"` (over-closed, never negative). Unlinked open + closed sharing dated `source\|market\|canonicalTicker\|entryDate\|entryPrice` with differing quantities and without distinct `tradeId`s flag `"ambiguous-overlap"` without blind subtraction. Exported `effectiveQuantity`. | `src/lib/portfolio/positions.test.ts` (linked 10−4=6, over-closed 10−12, unlinked ambiguous overlap, plus preserved JPL full closure) | **PASS** |
| **F06** (P1) | Global CSV and XLSX exports summed duplicate rows (`₹2,400` instead of `₹1,200`) with no provenance or exclusion distinction. | `ExportPortfolio` exported raw rows without reconciliation or provenance columns. | `src/components/ExportPortfolio.tsx`, `src/pages/Index.tsx` | Defaulted export mode to `"reconciled"` with an explicit `"raw"` (`Raw stored records`) toggle. Runs `reconcileLots` automatically for standalone callers and uses `excluded` prop from `Index.tsx`; applies `effectiveQuantity`; preserves existing 18 CSV columns and appends `Market`, `Source`, `Trade ID`, `Counted`, `Exclusion Reason`, `Cost Status`, `Price Status`. | `src/components/ExportPortfolio.test.tsx` (HEROMOTORS reconciled 1 row vs raw 2 rows in both CSV and XLSX; unknown zero cost left blank) | **PASS** |
| **F07** (P2) | Same-day F&O exit of unknown direction dropped silently from Today's P&L without partial-coverage signal. | `contractsToday` bypassed `fnoResult`, and during initial remediation `dayExcluded` was also constructed *before* the `fnoTodayExcluded` loop (caught by the new regression test). | `src/pages/Index.tsx` | Mapped `contractsToday` through `fnoResult`, counted unscoreable exits in `dayExcluded` (ordered **after** the `fnoTodayExcluded` loop), set `partialDay = true`, and removed unused `calcFnOPnL` import. | `src/pages/Index.test.tsx` (unknown-direction same-day F&O exit + priced `+₹200` move verifies partial coverage disclosure) | **PASS** |

Preserved regressions confirmed passing inside integrated suite: HEROMOTORS normalized duplicate (`positions.test.ts` + `ExportPortfolio.test.tsx`), JPL matching full closure (`positions.test.ts`).

### 2.2 Security (S01, S06 & Remaining S02–S05)

| ID | Original Finding | Root Cause | Files Modified / Added | Fix Implemented / Disposition | Verification | Result |
|---|---|---|---|---|---|---|
| **S01** (P1) | `xlsx@0.18.5` had 2 high advisories (`GHSA-4r6h-8v6p-xvw6`, `GHSA-5pgg-2g8v-p4x9`); `XLSX.read` ran before safety checks. | Unpatched npm-registry SheetJS + missing pre-parse archive validation. | `src/lib/portfolio/workbookGuard.ts` (new), `src/lib/portfolio/workbookGuard.test.ts` (new), `src/components/ImportTradesDialog.tsx`, `package.json`, `package-lock.json` | Upgraded `xlsx` to official SheetJS `0.20.3` (`https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, integrity `sha512-oLDq3jw7AcLqKWH2AhCpVTZl8mf6X2YReP+Neh0SJUzV/BdZYjth94tG5toiMB1PPrYtxOCfaoUCkvtuH+3AJA==`, Apache-2.0). Added `validateWorkbookBuffer` pre-parse guard before dynamic `import("xlsx")`: checks `.csv`/`.xlsx`/`.xls` extension, non-empty buffer, CSV NUL bytes, ZIP/OLE2 magic bytes, ZIP Central Directory entry count (≤128), uncompressed bytes (≤25 MB), compression ratio (≤100×), and rejects ZIP64. Passed `cellFormula: false, cellHTML: false, cellStyles: false, WTF: false` to `XLSX.read`. | `workbookGuard.test.ts` (5/5 passed), live browser `spoofed-xlsx-rejected` (`true`), `groww-xlsx-0.20.3-preview` (`true`), production build (`xlsx-BGhuli8m.js` 500.06 kB) | **PASS** |
| **S06** (P2) | `functions/api/_lib/log.ts` clipped free-text `Error.message` without redaction. | Length clipping does not scrub embedded tokens/secrets. | `functions/api/_lib/log.ts`, `functions/api/_lib/log.test.ts` (new) | Added `redactString` scrubbing Bearer/Basic tokens, query parameters (`token=`, `api_key=`, `secret=`, etc.), `AIza...`, `gsk_/sk_/pk_...`, and JWT strings in free-text log fields including `Error.message`. | `functions/api/_lib/log.test.ts` (1/1 passed) | **PASS** |
| **S02** (P2) | In-memory rate limits (`AI 10`, `chat 20`, `sync 6`/min) are per-isolate. | Architectural Cloudflare Workers edge WAF requirement. | — (unchanged) | Deferred to public-exposure infrastructure setup; local invite-only app remains protected by auth & local limiter. | Documented residual risk | **OPEN (Infra)** |
| **S03** (P2) | OAuth state read/remove in `functions/api/brokers/_lib/store.ts` is non-atomic. | Requires Durable Object / transactional store prior to live broker enablement. | — (unchanged) | Live broker integrations remain fail-closed (`provider_disabled` / `setup_required`). | Documented residual risk | **OPEN (Before X02)** |
| **S04** (P3) | Static `public/_headers` retains `unsafe-eval`. | Requires separate CSP audit against runtime deps. | — (unchanged) | API middleware headers remain strict; static tightening deferred to avoid breaking approved bundle without dedicated regression scope. | Documented residual risk | **OPEN (L)** |
| **S05** (P3) | CORS `Allow-Methods` (`GET/POST/OPTIONS`) omits `PATCH/DELETE` used by same-origin broker client. | Same-origin requests do not use CORS preflight. | — (unchanged) | Do not broaden CORS blindly; same-origin contract documented here. | Documented contract | **OPEN (L / Contract)** |

### 2.3 Accessibility (A01), Engineering (E01–E05), Governance (G01) & Parity (P05)

| ID | Original Finding | Root Cause | Files Modified / Added | Fix Implemented | Verification | Result |
|---|---|---|---|---|---|---|
| **A01** (P2) | Dark-theme table focus contrast 2.05:1 (highlighted) / 2.20:1 (resting) < 3:1 WCAG 2.2 SC 1.4.11. | Translucent `rgba(0, 96, 226, 0.7)` rendered directly over `#0F1630` / `#172042`. | `src/styles/c2.css` | Preserved approved `2px solid rgba(0, 96, 226, 0.7)` outline in both themes. Added dark-only `--table-focus-halo: #E8EEF8` backing/halo (`box-shadow: 0 0 0 2px #E8EEF8, 0 0 0 4px #E8EEF8` on controls; `inset 0 0 0 4px #E8EEF8` on `.c2-table-frame:has(> .c2-column-scroll:focus-visible)::after`). | Computed contrast + browser `runtime.json` + inspected PNG close-ups (§5) | **PASS** |
| **E01** (P1) | `PriceAlerts.test.tsx:76` exceeded 5s timeout in integrated Vitest run. | Unscoped dialog queries + test contention. | `src/components/PriceAlerts.test.tsx` | Scoped dialog queries with `within(dialog)`. Verified under Vitest `4.1.12` (`--maxWorkers=3`, uncontended run). | Integrated run passed (6/6 in `PriceAlerts.test.tsx`, 169/169 files) | **PASS** |
| **E03** (P3) | Stale Browserslist data warning (18 months old) in build log. | Outdated `caniuse-lite` in lockfile. | `package-lock.json` | Refreshed via dependency maintenance. | `.zf/p101-build.log`: `browserslistStale: false` | **PASS** |
| **G01** (P1) | `openspec/changes/v2-dashboard-restoration/` failed strict validation (`no delta found`). | Missing capability delta specs under `specs/`. | `openspec/changes/v2-dashboard-restoration/specs/financial-integrity/spec.md` (new), `.../specs/restored-platform/spec.md` (new) | Authored reviewed capability deltas covering F01–F07, API headers, fail-closed brokers, `PRICE_CACHE` key shape, and workbook guard. | `openspec validate --strict --no-interactive`: all 3 changes valid | **PASS** |
| **P05** (P2) | Candlestick chart canvas palette initialized only on mount (did not react to theme switch). | Missing theme-reactive `applyOptions` effect. | `src/components/PortfolioCharts.tsx`, `src/components/PortfolioCharts.test.tsx`, `src/pages/Index.test.tsx` | Wired `useChartColors()` + `applyOptions` effect; added `applyOptions` stub to chart mocks in tests. | `PortfolioCharts.test.tsx` (7/7 passed), `Index.test.tsx` (35/35 passed) | **PASS** |

---

## 3. Dependency Security Audit (Before → Mid → After)

| Snapshot | Evidence File | Total | Critical | High | Moderate | Low |
|---|---|---:|---:|---:|---:|---:|
| Before (Phase 10 baseline) | `.zf/p101-audit-before.json` | **45** | **5** | **17** | **22** | **1** |
| Mid (after direct upgrades, before `npm audit fix`) | `.zf/p101-audit-mid.json` | **15** | **2** | **2** | **11** | **0** |
| **After (Phase 10.1 final)** | `.zf/p101-audit-after.json` | **2** | **0** | **0** | **2** | **0** |

### 3.1 Original 5 Critical & 17 High Packages — All Resolved

- **Critical (5 → 0):** `cross-spawn` (`7.0.0–7.1.0` → **`7.1.2`**), `tinypool` (removed from lockfile via Vitest 4), `vite` (`<=6.4.5` → **`6.4.6`**), `vitest` (`<=4.1.10` → **`4.1.12`**), `websocket-driver` (`<=0.8.2` → **`0.8.3`**).
- **High (17 → 0):** `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js` (via **`firebase 13.5.1`**), `brace-expansion`, `browserslist`, `form-data`, `js-yaml`, `jsdom` (**`31.3.0`**), `nanoid`, `parse5`, `postcss` (**`8.5.35`**), `react-router` (via **`react-router-dom 7.18.8`**), `source-map-js`, `ws`, `xlsx` (**`0.20.3`** from `cdn.sheetjs.com`), `zod` (**`4.6.7`**). (`eslint` → `9.39.5`, `typescript-eslint` → `8.77.0`, `esbuild` → `0.25.12`.)

### 3.2 Accepted Residual Dependency Risks (2 Moderate, 0 Critical/High)

| Package | Path | Severity | Advisories | Residual Risk Justification |
|---|---|---|---|---|
| `@tailwindcss/typography` | direct dev/build dep → `postcss-selector-parser` | Moderate | Via `postcss-selector-parser` | Not executed at runtime or on untrusted user input; only processes static repo CSS during `vite build`. `npm audit fix --force` proposes a breaking downgrade to `@tailwindcss/typography@0.5.4`, which would regress styling. No upstream non-breaking fix currently available. |
| `postcss-selector-parser` | transitive under `@tailwindcss/typography` | Moderate | `GHSA-rj75-hqrm-r3gf`, `GHSA-67xj-gfww-g738` (quadratic complexity selector parsing) | Build-time CSS plugin only; browser bundle does not include `postcss-selector-parser`. Accepted until `@tailwindcss/typography` ships a patched dependency range. |

---

## 4. Accessibility Measurements & Browser Verification

Evidence: [runtime.json](browser/runtime.json) and PNG captures in `docs/audits/phase10.1/browser/`. Executed on loopback-only emulators (`http://127.0.0.1:5197`, `9099`, `8188`) with synthetic seeded data (`sample@example.invalid`).

### 4.1 A01 Focus Contrast Calculations (WCAG 2.2 SC 1.4.11 ≥ 3:1)

Formula: sRGB-linearized relative luminance; `rgba(0, 96, 226, 0.7)` composited with channel rounding.

| Theme / Surface | Row BG | Indicator Layer | Before (Phase 10) | After (Phase 10.1) | Requirement | Result |
|---|---|---|---:|---:|---:|---|
| Light resting | `#FFFFFF` | Blue@0.7 over `#FFFFFF` | 3.23:1 | **3.23:1** | ≥3:1 | PASS |
| Light highlighted/hover | `#F2F5FA` | Blue@0.7 over `#F2F5FA` | 3.06:1 | **3.06:1** | ≥3:1 | PASS |
| Dark resting | `#0F1630` | `#E8EEF8` halo vs `#0F1630` | — | **15.30:1** | ≥3:1 | PASS |
| Dark resting | `#0F1630` | Blue@0.7 over `#E8EEF8` (`rgb(70,139,233)`) vs `#0F1630` | 2.20:1 (FAIL) | **5.20:1** | ≥3:1 | PASS |
| Dark highlighted/selected | `#172042` | `#E8EEF8` halo vs `#172042` | — | **13.63:1** | ≥3:1 | PASS |
| Dark highlighted/selected | `#172042` | Blue@0.7 over `#E8EEF8` (`rgb(70,139,233)`) vs `#172042` | 2.05:1 (FAIL) | **4.64:1** | ≥3:1 | PASS |

Note: Internal contrast between the concentric halo `#E8EEF8` and blue-over-halo `rgb(70,139,233)` is 2.94:1; both layers independently exceed 3:1 against `#0F1630` and `#172042`.

All 10 captured `:focus-visible` states in `runtime.json` (`light`/`dark` × `holdings-control`, `holdings-scroller`, `holdings-selected-row`, `history-sort`, `history-scroller`) verified `matchesFocusVisible: true`. Dark scroller overlays verified `afterOutline: rgba(0, 96, 226, 0.7) solid 2px`, `afterBoxShadow: rgb(232, 238, 248) 0px 0px 0px 4px inset`, `afterZIndex: 4`.

### 4.2 Visual Inspection of Captured Renders

- **Approved design preservation:** Inspected [light-1440-overview.png](browser/light-1440-overview.png), [dark-1440-overview.png](browser/dark-1440-overview.png), [light-1440-holdings.png](browser/light-1440-holdings.png), [dark-1440-holdings.png](browser/dark-1440-holdings.png), [light-1440-export.png](browser/light-1440-export.png), [dark-1440-export.png](browser/dark-1440-export.png) alongside Phase 9.2 `docs/screenshots/phase92/final/`. Layout, typography, spacing, opaque pinned cells, borders, shadows, and palette remain unchanged. (Phase 9.2's overview baseline contained 2 extra previously imported unpriced rows; fresh Phase 10.1 seed contains 2 active equities: ZFALPHA, ZFBETA.) Export adds the clean `Reconciled ledger` / `Raw stored records` toggle matching C2 controls.
- **Focus close-ups:** Inspected [light-focus-holdings-scroller.png](browser/light-focus-holdings-scroller.png), [light-focus-history-sort.png](browser/light-focus-history-sort.png), [dark-focus-holdings-control.png](browser/dark-focus-holdings-control.png), [dark-focus-holdings-scroller.png](browser/dark-focus-holdings-scroller.png), [dark-focus-history-sort.png](browser/dark-focus-history-sort.png), [dark-focus-history-scroller.png](browser/dark-focus-history-scroller.png). Dark focus rings render crisp and uninterrupted around buttons and above sticky columns on all four scroller edges.
- **Colour-vision deficiency (CVD) simulations:** Inspected Machado 2009 sRGB SVG filter captures on dark Holdings: [cvd-protan-dark-holdings.png](browser/cvd-protan-dark-holdings.png), [cvd-deutan-dark-holdings.png](browser/cvd-deutan-dark-holdings.png), [cvd-tritan-dark-holdings.png](browser/cvd-tritan-dark-holdings.png). Gain/loss values remain clearly distinguishable via explicit `+`/`−` signs and `Open`/`Closed ↑` text pills; no hue-only reliance on Holdings. *Limitation:* Calendar heatmap, chart series, OS High Contrast, and assistive-technology certification remain outside this check (X04).

### 4.3 210-Visit Matrix, Zoom, Keyboard & Live Import Checks

- **Matrix:** **210/210 visits** (15 destinations × 2 themes × 6 widths `[1920, 1440, 1024, 768, 390, 320]` + real Chrome 200% zoom `1440→720 CSS px @ DPR 2`): `badPage: 0`, `badMain: 0`, `missingTok: 0`, `clipped: 0`, `small: 0`, `wrongTheme: 0`, `wrongZoom: 0`.
- **Keyboard & motion:** `Ctrl+K` palette → `Tab` (`tabMoved: true`) → `Shift+Tab` → `Escape` focus return confirmed at 200% zoom; `refreshAnim: "none"` under `prefers-reduced-motion: reduce`.
- **Live import preview (`xlsx@0.20.3` + `workbookGuard`):** `spoofed-xlsx-rejected: true`, `groww-xlsx-0.20.3-preview: true`, `zerodha-csv-distinct-trade-ids-preview: true`.
- **Network & console:** `blocked: []`, `errors: []` (0 uncaught page errors). Only loopback origins (`127.0.0.1:5197`, `9099`, `8188`). Recorded **150 HTTP 503** responses strictly from disabled offline services (`/api/access` 1, `/api/brokers/connections` 1, `/api/quotes` 15, `/api/candles` 63, `/api/index-history` 28, `/api/news` 14, `/api/ai` 14, `/api/brokers/providers` 14). Console counts: `{ info: 1, error: 192, warning: 44 }` (error count consistent with 150 disabled-service 503s plus 42 index-history/AI client logs; not every warning line was individually classified).
- **Harness fix note:** Diagnosed and fixed two audit-harness issues in `docs/audits/phase10.1/check.mjs`: (1) Miniflare/workerd on Windows returned HTTP 500 `Network connection lost.` when `dir` exceeded ~117 chars — moved `dir` to `.zf/p101-rt-<pid>` while keeping Playwright's profile outside the repo via `ZF_PHASE9_TEMP` and ignoring `**/.zf/**` in Vite's watcher; (2) scoped `Holdings`/`All positions` tab clicks to `.c2-holdings-view`.

---

## 5. Integrated Test, Emulator & Build Results

| Verification Check | Before (Phase 10) | After (Phase 10.1) | Evidence / Notes |
|---|---|---|---|
| `tsc -p tsconfig.app.json --noEmit` | Exit 0 | **Exit 0** | Clean |
| `tsc -p tsconfig.functions.json --noEmit` | Exit 0 | **Exit 0** | Clean |
| `npm run lint` | Exit 0 | **Exit 0 (0 warnings)** | Clean |
| `node --test local/vite-config.test.mjs` | — | **18/18 passed** | Clean |
| `openspec validate --strict --no-interactive` | 2 valid, 1 invalid (G01) | **3/3 valid** | `v2-dashboard-restoration`, `phase91-visual-corrections`, `phase92-table-surfaces` |
| `npm run build` | Exit 0 (stale Browserslist) | **Exit 0**, 0 stale Browserslist | `.zf/p101-build.log`; `Index-DCOCCwIn.js` 1,482.04 kB (gzip 428.66 kB), `firestore-CCuJA6l0.js` 549.36 kB, `xlsx-BGhuli8m.js` 500.06 kB, `index-DuswGfUm.js` 403.55 kB, `statementImport-CvlFECHh.js` 310.29 kB, `auth-CGI0Qn88.js` 137.82 kB, `Index-Dc77f8jp.css` 110.61 kB, `index-CoblPUrL.css` 109.05 kB. Benign Rollup notices: `zod/v4/core/{util,regexes}.js` `@__PURE__` comment position, `lightweight-charts` static+dynamic import (`CloseBarCard.tsx`), and >500 kB chunk size notices (**E02**). `MarketCalendarQa` absent (`dev_chunk_hits=0`, `qa_content_hits=0`). |
| Full integrated Vitest (`--maxWorkers=3`) | 166/170 pass, **1 fail (E01)**, 3 deferred | **169/169 pass**, 3 emulator files skipped; **1,950 passed, 0 failed, 27 skipped** (1,977 total, 218.54s) | `.zf/p101-tests-final.json` & `.log`. All 514 suites passed. Note: `act(...)` warnings = 281, missing Description warnings = 4 (**E04**). |
| `npm run test:rules` | 22/22 passed | **22/22 passed**, exit 0 | `.zf/7a-rules-FSbjsx/results.json` |
| `npm run test:migration` | 4 passed / 1 skipped | **4 passed / 1 skipped**, exit 0 | `.zf/7a-migration-8YecdR/results.json`. 1 skip = **X01** (`authImport.emulator.test.ts:75`, known Auth emulator `importUsers`→sign-in `EMAIL_NOT_FOUND` limitation across `firebase-tools` 13.29.2/14.11.0/15.34.1). |
| **Disjoint total** | 1,956 pass / 1 fail / 1 skip | **1,976 passed / 0 failed / 1 documented external skip (X01)** | Zero failures in integrated suite and emulators. |

Key regression & updated test files (all passed inside integrated Vitest run): `merge.test.ts` (9), `groww.test.ts` (11), `positions.test.ts` (14), `statementImport.test.ts` (6), `ExportPortfolio.test.tsx` (4), `valuation.test.ts` (44), `Index.test.tsx` (35), `workbookGuard.test.ts` (5), `log.test.ts` (1), `PortfolioCharts.test.tsx` (7), `PriceAlerts.test.tsx` (6).

Initial Phase 10.1 integrated run (`.zf/p101-tests.json`, run concurrently with build) surfaced Vitest 4 / jsdom 31 / `useChartColors` mock adjustments (`write.mockClear()` in `ExportPortfolio.test.tsx`, `applyOptions: () => {}` in `PortfolioCharts.test.tsx` & `Index.test.tsx`, inline `style.color` check in `Index.test.tsx:145`). After updating those tests, the clean uncontended integrated run passed 100%.

---

## 6. Repository Preservation Evidence

- **Branch & worktree:** `release/zenfolio-c2` (linked worktree; HEAD `d884a58729435e906b24c9399b264dc665ff2c46`).
- **Staged index:** **Empty** (`git diff --cached --name-only` returned no paths). No commit, push, merge, or deploy executed.
- **220 recovered paths (`docs/audits/phase10/recovered.txt`) & 2,127 baseline hashes (`docs/audits/phase10/sha256.json`):**
  - At entry (before Phase 10.1 edits): **220/220 present, 220/220 SHA-256 matched, 0/2,127 drifted**.
  - Post-remediation: **220/220 present (0 missing), 2,127/2,127 present (0 missing)**; **18** of the 220 recovered paths and **36** of the 2,127 hashed paths changed — **100% are authorized Phase 10.1 remediation files** (zero Phase 10 audit files, zero historical records, zero unrelated modules modified).
- **Missing historical exclusion manifest:** `.zf/8a-vite-final-approved.json` (164-path manifest referenced in `docs/HANDOFF.md:84`) is **confirmed absent** (`manifestExists: false`). Do **not** assume historical exclusion membership has been recovered.

### Phase 10.1 Modified / Created Files Inventory

- **Modified (36 pre-existing paths from `sha256.json`):** `src/data/sampleData.ts`, `src/lib/brokers/{contracts,merge,merge.test}.ts`, `src/components/dashboard/Brokers.tsx`, `functions/api/brokers/_lib/providers/{groww,groww.test,upstox,zerodha}.ts`, `src/lib/portfolio/{valuation,valuation.test,positions,positions.test,pnlCharts,summaryTiles}.ts`, `src/lib/{statementImport,statementImport.test}.ts`, `src/components/history/{positionHistory.ts,PositionHistoryTable.tsx}`, `src/components/{ExportPortfolio.tsx,ExportPortfolio.test.tsx,ImportTradesDialog.tsx,PortfolioTable.tsx,TradeHistory.tsx,DashboardStats.tsx,AIInsights.tsx,PortfolioCharts.tsx,PortfolioCharts.test.tsx,PriceAlerts.test.tsx}`, `src/pages/{Index.tsx,Index.test.tsx}`, `functions/api/assistant/_lib/tools/portfolio.ts`, `functions/api/_lib/log.ts`, `src/styles/c2.css`, `package.json`, `package-lock.json`.
- **Added:** `src/lib/portfolio/workbookGuard.ts`, `src/lib/portfolio/workbookGuard.test.ts`, `functions/api/_lib/log.test.ts`, `openspec/changes/v2-dashboard-restoration/specs/financial-integrity/spec.md`, `openspec/changes/v2-dashboard-restoration/specs/restored-platform/spec.md`, `docs/audits/phase10.1/check.mjs`, `docs/audits/phase10.1/browser/*`, and this report.

---

## 7. Remaining Risks & Non-Blocking Items Carried Forward

- **External / Owner-Gated (not resolvable in local remediation):**
  - **X01:** Real Firebase Auth staging rehearsal for bcrypt-imported password sign-in (`authImport.emulator.test.ts:75` skipped in emulator).
  - **X02:** Authorized live broker credentials, registered sandboxes, and licensing before enabling providers.
  - **X03:** Physical iOS/Android touch, safe-area dock, keyboard, and screen-reader testing (NVDA/VoiceOver).
  - **X04:** Full colour-vision & OS High Contrast certification across Market Calendar heatmap, chart series, and accent presets (dark Holdings CVD simulation captures completed).
  - **Historical manifest:** Missing `.zf/8a-vite-final-approved.json` (164-path exclusion manifest).
- **Security / Architecture (disclosed, outside narrow Phase 10.1 remediation):** **S02** (edge WAF rate limits before public exposure), **S03** (atomic OAuth state via Durable Object before X02), **S04** (`public/_headers` `unsafe-eval`), **S05** (CORS same-origin contract for `PATCH`/`DELETE`).
- **Residual Moderate Advisories:** `@tailwindcss/typography` → `postcss-selector-parser` (2 moderate, build-time CSS only; §3.2).
- **Parity / Engineering Hygiene (lower priority, unchanged to respect minimal scope & visual freeze):** **P01** (Dashboard leaders using stored marks), **P02** (F&O deep link tab), **P03** (individual quote as-of in mixed lists), **P04** (Holdings default tab sort subset), **P06** (History trading sessions vs elapsed days label), **E02** (chunk sizes >500 kB), **E04** (281 React `act(...)` + 4 missing Description test warnings), **E05** (2 Recharts mount width warnings observed in Phase 10 reduced-motion diagnostic).

---

## 8. Next Step (Decision Point for Project Owner)

All authorized Phase 10.1 remediation work and local verification gates are complete with **0 unresolved P0/P1 defects**, **0 critical/high dependency advisories**, **210/210 browser checks passing**, **1,976 passing / 0 failing tests** (1 documented external Auth-emulator skip), **valid OpenSpec governance**, and **intact approved Phase 9.2 visuals**.

The decision to authorize:
1. An **independent Phase 10.2 / reassessment audit** to re-score against the 95/100 threshold,
2. Resolution or explicit waiver of carried-forward external/non-blocking items (`X01–X04`, `S02–S05`, `P01–P04`, `P06`, `E02`, `E04`, `E05`, missing 164-path manifest), and
3. Any future Git commit, merge, deployment, or release preparation

remains solely with the project owner.
