# Phase 10.8 — Independent Acceptance Audit

**Verdict: `CONDITIONAL FAIL` — 89/100 (Threshold: 95/100).**  
**All three Phase 10.6 P1 defects (`F106-01`, `F106-02`, `F106-03`) are independently verified resolved. Zero P0/P1 defects remain open.**  
**Mandatory OpenSpec governance gate: `FAIL` (6 pre-existing historical changes).** Five secondary **P2** hardening findings (`F108-01`..`F108-05`) and external verifications `X01`–`X04` remain open. No release preparation is authorized.

**Repository:** `E:/workspace/ZenFolio-V2-Release` · Branch: `release/zenfolio-c2` · HEAD: `d884a58729435e906b24c9399b264dc665ff2c46`  
**Audit nature:** Strictly read-only against application source, tests, dependencies, configuration, and historical specs.

---

## 1. Score & Mandatory Gates

| Category | Max | Score |
|---|---:|---:|
| Visual design and consistency | 25 | 24 |
| Functional completeness | 20 | 17 |
| Financial integrity | 20 | 18 |
| Accessibility and responsiveness | 15 | 13 |
| Engineering quality | 10 | 9 |
| Security and release readiness | 10 | 8 |
| **TOTAL** | **100** | **89** |

| Mandatory Gate | Result |
|---|---|
| Anti-AI-Slop | **PASS** |
| Financial integrity | **PASS** |
| Security clearance (local) | **PASS** (external `NOT VERIFIED`) |
| Repository preservation | **PASS** |
| OpenSpec governance | **FAIL** (`6 passed, 6 failed`) |
| Zero unresolved P0/P1 defects | **PASS** |

Evidence: [acceptance-score.json](acceptance-score.json) · [remaining-blockers.json](remaining-blockers.json)

---

## 2. Independent Verification of Phase 10.6 P1 Defects

Evidence: [f106-defect-reproduction.json](f106-defect-reproduction.json) · [order-independence.json](order-independence.json) · [date-normalization.json](date-normalization.json) · [status-normalization.json](status-normalization.json)

| Defect | Independent Verdict | Key Proof |
|---|---|---|
| **F106-01** (CSV row-order valuation) | **RESOLVED** | `opening-first.csv` and `sale-first.csv` both import 2 identical canonical records (excluding `importedAt`), yielding `₹720` confirmed open value and `₹240` realised. Sparse XLSX opening-first vs. sale-first identical. `20/20` shuffled 5-row CSV permutations identical. `1,220/1,220` independent Mulberry32 runs show `0` order-dependence failures. |
| **F106-02** (Fabricated dates) | **RESOLVED_WITH_NOTES** | Blank, missing, and `null` dates remain unknown (`entryDate` omitted/`""`, `acquisitionDateKnown: false`) across CSV, `manual.ts`, `syncPlan.ts`, and `parseSnapshot.ts`; `importedAt` kept separate; `exitDate < entryDate` blocked; `01/15/2026` ambiguous date returns `null` rather than silently swapping day/month. |
| **F106-03** (Invalid status coercion) | **RESOLVED_WITH_NOTES** | Exact token allowlist in `transactionContract.ts` separates `Direction` (`BUY`/`SELL`/`UNKNOWN`) and `Lifecycle`. All 28 tested tokens classify accurately (`not sold`, `profitless`, `trade reversal`, `VOID`, `Cancelled`, `Canceled`, `Rejected`, `Reversed`, `Pending`, `Failed`, `""` all yield `ok: false, isOpen: false, isClosed: false`). `template.csv` blocks `BADSTATE` (`VOID`) and gates unrelated `NODATE` import behind checkbox confirmation (`disabled: true -> false`). `stored.json` quarantines `BROKEN` `VOID` (`Invalid status`, `Counted: No`, blank P&L in raw; omitted in reconciled; `₹1,920` open, `₹120` realised). |

### Critical Financial Test — `NODATE` `₹240` Realised P&L

- **₹120** comes from dated, linked `JPL` (`parentLotId: "P-JPL"`, `entryDate: "2025-03-09"`, `exitDate: "2026-01-04"`, qty 4, `100 → 130`).
- **₹120** comes from `NODATE` Row B, which is a **self-contained closed lot** with explicit `entryPrice: 100`, `exitPrice: 130`, `quantity: 4`, `exitDate: "2026-01-04"`, `status: "Sold Profit"`.
- Verified: **`nodateHasFabricatedEntryDate: false`**, **`nodateHasAllocationEdge: false`**, **`nodateOpenExcluded: true`** (`ambiguous-overlap`). Matches the exact Phase 10.6 audit rule assessing self-contained closed sale records independently of remaining-balance allocation.

---

## 3. Five Secondary P2 Findings Identified Independently

1. **`F108-01` (P2) — `src/lib/portfolio/csvImport.ts:375`:** Duplicate **identical** header strings (e.g., two `"Entry Price"` columns) silently overwrite the earlier cell value in `cells[header]` (`100` overwritten by `999`) before `parseEntries` duplicate-column conflict detection runs.
2. **`F108-02` (P2) — `src/components/ImportTradesDialog.tsx:28-34`:** `isTemplateHeaderRow` returns `false` whenever an `ISIN` column is present, even though Phase 10.7 added `isin` to `csvImport.ts`'s `COLUMN_MAP`. Template CSVs with `ISIN` fall back to `statementImport.ts` (`broker: "unknown"`).
3. **`F108-03` (P2) — `src/lib/portfolio/csvImport.ts:294`, `manual.ts`:** Contradictory explicit closed labels (`"Sold Profit"` with `exitPrice: 80 < entryPrice: 100`, or `"Sold Loss"` with `exitPrice: 120 > entryPrice: 100`) are accepted without error.
4. **`F108-04` (P2) — `src/lib/portfolio/syncPlan.ts:253,384`:** Previously synced INDmoney row carrying an invalid status (`VOID`) is grouped into `previousClosed` (`!isOpen(row)`) and overwritten by a matching derived closed row (`"Sold Profit"`); break-even FIFO sales (`sellPrice === averageBuyPrice`) are labeled `"Sold Profit"` instead of `"Sold"`.
5. **`F108-05` (P2, pre-existing V2) — `src/lib/portfolio/positions.ts:230-239`:** Pre-stored conflicting opening rows sharing the same `tradeId` remain order-dependent (`[100,150]` keeps `₹1,000`; `[150,100]` keeps `₹1,500`). New duplicate imports are blocked by `findDuplicateImports`.

---

## 4. Independent Property, Financial & Broker Verification

- **Seed `108202612` (Mulberry32, independent of Phase 10.6/10.7 LCG `1062412`):** `1,220` runs (`300` equity scenarios × `4` permutations + `20` shuffled 5-row CSV runs), **`0` failures**, **`0` conservation violations** ([independent-property-tests.json](independent-property-tests.json), [quantity-conservation.json](quantity-conservation.json)). *(Initial calibration fixed 2 harness assumptions: unlinked ambiguous scenarios 05/06/08 had generated distinct `tradeId`s instead of absent IDs, scenario 29 checked `unrealisedInr: null` where `portfolioTotals` returns `0` with `pricedCount: 0, unpricedCount: 1`, and pooled Node `Buffer.buffer` was replaced with unpooled `Uint8Array` buffers in security probes.)*
- **Phase 10.5 ledger exact match:** Open MV **`₹5,570`**, priced capital **`₹3,600`**, unrealised **`+₹770`**, realised **`+₹1,320`**, combined **`₹2,090`** ([financial-verification.json](financial-verification.json)).
- **F&O controls:** Long `−900` gross / `−923` net, short `+900` gross / `+877` net, unknown direction `null`.
- **Brokers ([broker-compatibility.json](broker-compatibility.json)):** Groww (`Trade Level` + `Scrip Level` dedup, `VOID`/`Cancelled`/contradictory `Active`+sale skipped, `statementPnl` retained, repeat import skipped), Zerodha Console (`tradeId` preserved, blank `buyDate` stays `""`/`acquisitionDateKnown: false`, repeat import skipped), INDmoney `syncPlan` (missing `BUY` fill stays `""`/`acquisitionDateKnown: false`; see `F108-04`). Upstox and Dhan remain `NOT_VERIFIED_NO_REAL_FIXTURE`.

---

## 5. Exports, Cross-Surface, Browser & Accessibility

- **Independent raw RFC 4180 CSV + ZIP/OOXML XML read-back ([raw-export-verification.json](raw-export-verification.json), [reconciled-export-verification.json](reconciled-export-verification.json), [cross-surface-reconciliation.json](cross-surface-reconciliation.json), [chart-classification.json](chart-classification.json)):** `10/10` assertions passed across `opening-first`, `sale-first`, `template`, and `stored` (`reloadMatches: true`, `overflow: 0`, `blocked: 0`, `exceptions: 0`, `dashboardHasOpenValue: true`, `0` formulas, `0` shared strings).
- **Full browser matrix ([browser-verification.json](browser-verification.json), [accessibility-verification.json](accessibility-verification.json)):** `212` captures (`15` destinations × `2` themes × `6` viewports = `180` + `30` genuine 200% zoom + keyboard nav + accent persistence + reduced motion). `0` blocked origins, `0` page errors, `0` overflow, `0` clipping, `0` missing tokens. One `23.99976px` sub-pixel rounding notice on `accent-teal-overview`. Phase 9.2 radii/padding/borders/shadows match (table height delta reflects 2 vs. 3 holdings rows). The 6-accent bulk loop in `geometry108.mjs` hit a popover animation race on `Ember` and is reported incomplete (`Teal` persistence verified). Pre-existing `.c2-overview` `lotNotice` vertical grid gap remains unchanged per CSS freeze.

---

## 6. Engineering, Security, Governance & Preservation

| Check | Result | Exit |
|---|---|---:|
| App / Functions TypeScript, ESLint | Passed | `0` each |
| Vite Config (`local/vite-config.test.mjs`) | `18/18` | `0` |
| Synthetic Production Build (`%TEMP%/zf108-build`) | `3,625` modules, `DEV_CHUNK_LEAK=False` | `0` |
| Integrated Vitest (`vitest.json`) | `171` passed, `3` skipped (`174`); `2,035` passed, `27` skipped (`2,062`) | `0` |
| Firestore Rules Emulator | `22/22` | `0` |
| Migration Emulator | `4` passed, `1` skipped (`authImport.emulator.test.ts` documented emulator gap) | `0` |
| Runtime / Full `npm audit` | `0` runtime / `2` dev-only moderate (`@tailwindcss/typography@0.5.20` → `postcss-selector-parser@6.0.10`) | `0` / `1` |
| Strict OpenSpec (`--all --strict --no-interactive`) | `6 passed, 6 failed` — **GATE FAIL** | `1` |

- **Security ([security-verification.json](security-verification.json)):** CSV NUL, bad XLSX ZIP, oversized CSV, and formula injection probes all passed; external security clearance `NOT VERIFIED`.
- **Preservation ([repository-preservation.json](repository-preservation.json)):** Branch `release/zenfolio-c2`, HEAD `d884a58729435e906b24c9399b264dc665ff2c46`, staged `0`, `220/220` recovered, `2127/2127` baseline, exactly `39` Phase 10.7 scoped files verified unchanged during Phase 10.8, `0` unexpected edits. Historical 164-path exclusion manifest unavailable.
- **External ([external-verification.json](external-verification.json)):** `X01`, `X02` = `OWNER ACTION REQUIRED`; `X03`, `X04` = `NOT VERIFIED`.

---

## 7. Next Action

Stop and await owner review. No source modifications, no git staging/commits/push/merge/deploy, no release preparation, and no Phase 10.9 started.
