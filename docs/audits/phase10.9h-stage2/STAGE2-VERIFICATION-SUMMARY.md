# Phase 10.9H Stage 2 — Verification Summary

- **Repository:** `E:/workspace/ZenFolio-V2-Release`
- **Branch:** `release/zenfolio-c2`
- **HEAD:** `d884a58729435e906b24c9399b264dc665ff2c46`
- **Manifest compliance:** PASS — 19 modified + 5 added non-log files relative to `pre-approval/repository-checkpoint.json`, all inside `authorized-path-manifest.json`; 0 historical audit mismatches.
- **Stage 3 status:** NOT AUTHORIZED.
- **VCS / deploy status:** No commit, push, merge, or deployment performed.

## Continuation fixes applied

1. `src/lib/data/firestorePortfolioStore.ts` (+ `src/lib/data/firestorePortfolioStore.test.ts`): filtered `"ledger"` and `undefined` entries out of `mergeFields` on the legacy `!snapshot.ledger` save path so `{ ...snapshot, ledger: undefined }` cannot leak `"snapshot.ledger"`.
2. `src/lib/statementImport.ts` (+ `src/lib/statementImport.test.ts`): allowed explicit `Direction: Buy` rows only when `QuantitySold`, `SaleValue`, `SalePrice`, `SellDate`, and `Realised P&L` are all blank and status is not closed, while keeping all non-blank, zero, sell, missing/invalid direction, and closed-status combinations blocked.

## Verification results

| Check | Command | Status | Evidence / Result |
|---|---|---|---|
| Full Vitest regression (pre-continuation edits) | `node node_modules/vitest/vitest.mjs run --no-cache --maxWorkers=2` | PASS | 172 passed, 3 skipped (emulator suites), 0 failed; 2,108 tests passed, 27 skipped |
| Integrated Stage 2 Vitest (post-continuation edits) | `node node_modules/vitest/vitest.mjs run --no-cache --maxWorkers=2 ...` (17 files) | PASS | 17/17 files, 379/379 tests passed |
| TypeScript app | `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json` | PASS | Exit 0 (re-verified after continuation edits) |
| TypeScript functions | `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.functions.json` | PASS | Exit 0 |
| ESLint (full repo pre-edit + 4 edited files post-edit) | `node node_modules/eslint/bin/eslint.js ...` | PASS | Exit 0 |
| Production build | `node node_modules/vite/bin/vite.js build` | BLOCKED | Fails closed as designed: missing `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` |
| Header classification controls | `node docs/audits/phase10.9h-stage2/headers.cjs headers-final` | PASS | 104/104 passed, exit 0 (resolved the 2 failures in `headers-initial.log`) |
| Order, header, identity, and paired-sale matrices | `node docs/audits/phase10.9h-stage2/matrices.cjs matrix-resume` | PASS | Original 41/41, fresh 40/40, overlaps N/D/U/M/Q/P/R all 1 unique state, headers 360/360, compact 24/24, paired 96/96, e02 20/20, priceExtra 5/5, e03 120/120 |
| Permanent financial acceptance fixture (all 25 scenarios) | `node docs/audits/financial-acceptance-fixture/run.cjs docs/audits/phase10.9h-stage2 fixture-final 2` | PASS | 25 passed, 0 failed, 0 pending, exit 0 |
| Browser download content verification (independent oracle) | `downloads.cjs` via `run.cjs` (`export-verification.json`) | PASS | 56/56 complete and passing (14 Raw CSV, 14 Reconciled CSV, 14 Raw XLSX, 14 Reconciled XLSX) |
| Dashboard geometry (15 states at 1440×960) | `geometry-final.json` vs `before.json` | PASS | 14/15 states: 18px single line, KPI top 152px, gap 24px (548px gap eliminated); `conflicting-revision`: 36px natural wrap, KPI top 170px, gap 24px (530px shift eliminated) |
| Responsive, dark/light theme, 200% zoom, dialog focus | `node docs/audits/phase10.9h-stage2/chrome.cjs visual-resume` | PASS | 42/42 entries across `[1440, 320, 390, 768, 1024, 1920, 720]`, 0 overflow/clip/gutter/dialog issues; 14/14 reload traces preserve identical `ledger` and `stocks` hashes |
| Firebase emulator suites (`rules`, `firestoreImport`, `authImport`) | Skipped in Vitest without running emulators | NOT RUN | 3 files / 27 tests skipped |

## Note on reused Stage 3 script output

In `matrix-resume/e04-independent-verification.json`, the reused Stage 3 script reports `[196, 264]` (`paired: [96, 96]`):
- 66 entries (33 headers × 2 orders) test `template+alias` through `statementPreview` even though `classifyLayout` correctly returns `"ambiguous"` (blocking the template route).
- 2 entries (`proceeds conflict` × 2 orders) assert Stage 3's `reject`, whereas Phase 10.9H contract F-011 requires retaining reported `999`, counting calculated `42`, and marking `MATERIAL_DIFFERENCE`.

## Financial invariants check

1. Canonical classification/evidence model: PASS (`headerSchema.ts`, `headerClassification.ts`, `canonicalProjection.ts`).
2. Unsupported/ambiguous sale headers preserved as review evidence: PASS (F-007, F-008, F-025, `probe2` `compact`/`unknown`).
3. Unsupported evidence never creates positions: PASS (`0` rows/positions created; quarantined in `ledger`).
4. Conflicting P&L never silently resolved by arbitrary precedence: PASS (`reportedValues` retains all claims, `reportedRealisedPnl = null` on conflict, `MATERIAL_DIFFERENCE`, calculated gross counted).
5. Import order independence: PASS (41/41 original, 40/40 fresh, F-024 24/24 perms, overlap controls 1 unique state).
6. Identity permutations invariant: PASS (`e03` 120/120).
7. Paired-sale controls: PASS (`paired` 96/96).
8. Snapshot persistence preserves full ledger: PASS (`parseSnapshot.test.ts`, `usePortfolioSync.test.ts`, `visual-resume` 14/14 reload hashes).
9. Sync planning and commit preserve ledger: PASS (`firestore.test.ts`, `firestorePortfolioStore.test.ts`, `sync.test.ts`; residual size-check note logged in `remaining-blockers.json`).
10. Consumers use canonical projection: PASS (`Index.tsx` -> `project(...)`; `ExportPortfolio.tsx` consumes `model`; audited all call sites of `reconcileLots`, `findDuplicateImports`, `saleEconomics`, `realisedPnlInr`, `portfolioTotals`).
11. Exports consistent with canonical state: PASS (`export-verification.json` 56/56).
12. Existing valid portfolio behavior preserved: PASS (full Vitest 172/172 non-emulator files, 2,108/2,108 tests).
