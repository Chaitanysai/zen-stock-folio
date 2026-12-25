# Phase 10.2 — Independent Acceptance & Release Verification Report

**Project:** ZenFolio V2 (`E:/workspace/ZenFolio-V2-Release`)  
**Branch / HEAD:** `release/zenfolio-c2` @ `d884a58729435e906b24c9399b264dc665ff2c46`  
**Baseline Audited Against:** [Phase 10 Independent Acceptance](../phase10/INDEPENDENT-ACCEPTANCE.md) (77/100 FAIL) · [Phase 10.1 Remediation Report](../phase10.1/REMEDIATION-REPORT.md)  
**Authorization Scope:** Read-only independent audit, test execution, emulator verification, browser checks, dependency audit, synthetic financial/security probes, and Phase 10.2 evidence generation only. **Zero application, financial, auth, dependency, UI, spacing, test, or Git modifications were performed.**

---

## 1. Executive Verdict

**VERDICT: `CONDITIONAL FAIL` · 86/100 · threshold 95/100. Hold release preparation.**

Phase 10.1 achieved major, independently verified progress: all 5 critical and 17 high `npm audit` vulnerabilities are gone, `xlsx` is on official SheetJS `0.20.3` behind pre-parse bounds, dark-theme focus contrast clears WCAG 2.2 SC 1.4.11 (`5.20:1` / `4.64:1` blue-over-halo; `15.30:1` / `13.63:1` halo), the integrated Vitest suite (`1,950 passed / 0 failed / 27 emulator-only skipped`), rules emulator (`22/22`), migration emulator (`4 passed / 1 skipped X01`), TypeScript, ESLint, Vite config tests (`18/18`), production build (`0` stale Browserslist warnings), and 210-visit browser matrix all pass, and the approved Phase 9.2 design is preserved unchanged.

However, **independent adversarial reassessment did not confirm a 95/100 PASS**. This audit reproduced isolated defects that Phase 10.1's remediation report did not catch — specifically `P102-F1` (same-`tradeId` open+closed collision locks an open lot Active and drops the sale), `P102-F2` (default Holdings table omits `effectiveQuantities`, showing 10 vs 6), `P102-F3` (`ambiguous-overlap` undisclosed in reconciled CSV/XLSX; `broker.priceKnown: false` with stale positive `cmp` still values the lot while printing `Price Status: Unknown`), `P102-S1` (free-text `client_secret=`, `api_secret=`, `accessToken=` bypass `log.ts` regex), and `P102-G1` (`openspec validate --all --strict` returns **4 passed, 6 failed** due to 6 legacy changes lacking delta specs). External certifications (`X01–X04`) and the missing historical 164-path exclusion manifest also remain open.

---

## 2. Independent Score

| Category | Maximum | Phase 10 | Phase 10.2 | Evidence-Based Rationale |
|---|---:|---:|---:|---|
| Visual design and consistency | 25 | 24 | **24** | Approved Phase 9.2 design preserved unchanged; 12/12 accent presets keep semantic tokens invariant; Anti-AI-Slop PASS. Minor deduction retained for dense mobile calendar and narrow chart labels. |
| Functional completeness | 20 | 16 | **17** | P05 candlestick theme reactivity fixed (+1). Open `P01–P04`, `P06`, `P102-F2` (Holdings table `effectiveQuantities` omission), and unverified live paths prevent higher credit. |
| Financial integrity | 20 | 11 | **15** | Major gain (+4): F01, F02, F03, F07, HEROMOTORS duplicate, JPL closure, distinct `tradeId`s, linked 10−4=6 in reconciliation/All positions/Export, and default reconciled CSV/XLSX all verified. **−5 deducted** for reproduced `P102-F1`, `P102-F2`, `P102-F3`, `P102-F4`, and `P102-F5`. |
| Accessibility and responsiveness | 15 | 12 | **13** | A01 resolved (+1; verified computed and rendered in button, selected-row checkbox, and clipped scroller); 210/210 visits, real Chrome 200% zoom, `Tab`/`Shift+Tab`/`Escape`, reduced motion, Holdings CVD sims. **−2** for uncertified `X03` and `X04` (including populated Calendar heatmap CVD). |
| Engineering quality | 10 | 8 | **9** | E01, E03, and active G01 resolved (+1); `1,976 passed / 0 failed / 1 external skip (X01)`, clean `tsc`, `lint`, `vite-config` (`18/18`), and `vite build`. **−1** for 6 failing legacy OpenSpec changes (`--all`), `E02` chunk sizes, `E04` (`281` `act` + `4` Description warnings), and `42` Recharts `130×130` warnings. |
| Security and release readiness | 10 | 6 | **8** | S01, `xlsx@0.20.3`, `workbookGuard.ts`, and `npm audit` `5C/17H → 0C/0H/2M` (build-time only) verified (+2). **−2** for `P102-S1`, `P102-S2`, `S02–S05`, `X01`, `X02`, and missing 164-path exclusion manifest. |
| **TOTAL** | **100** | **77** | **86** | **Below 95/100 threshold.** |

Machine-readable record: [acceptance-score.json](acceptance-score.json).

---

## 3. Mandatory Gates

| Mandatory Gate | Result | Basis |
|---|---|---|
| 1. Anti-AI-Slop | **PASS** | Phase 9.2 approved visual hierarchy, restrained surfaces, spacing, typography, and opaque table cells remain intact with no decorative regressions. |
| 2. Financial integrity | **CONDITIONAL FAIL** | Core Phase 10 P1s are fixed, **but** adversarial checks reproduced `P102-F1`, `P102-F2`, and `P102-F3` (plus minor `P102-F4`/`P102-F5`). Must resolve before clearing Financial Integrity. |
| 3. Security clearance | **PASS (local scope, conditions open)** | 0 critical / 0 high advisories; official `xlsx@0.20.3` + pre-parse guard verified; 2 moderate build-time advisories absent from `dist/`. `P102-S1`, `S02`, `S03`, `X01`, `X02` remain open before public exposure/live brokers. |
| 4. Repository preservation | **PASS (missing historical manifest disclosed)** | Exact expected branch & HEAD, empty staged index, 220/220 recovered & 2,127/2,127 baseline paths present, 0 Phase 10 audit files modified, 0 unauthorized edits. `.zf/8a-vite-final-approved.json` remains absent. |
| 5. OpenSpec governance | **PARTIAL (`P102-G1`)** | 4/10 pass `--all --strict` (including all 3 active Phase 9/10 changes: `v2-dashboard-restoration`, `phase91-visual-corrections`, `phase92-table-surfaces`, plus `phase6b-completeness`); 6 pre-existing legacy changes fail `no deltas found`. |
| 6. Zero unresolved P0/P1 defects | **PASS (with escalation note)** | 0 confirmed P0s, 0 confirmed production P1s. **`P102-F1` is currently P2** — it escalates to **P1** if any supported broker/statement format reuses a buy `tradeId` on a closed-lot export. |

---

## 4. Financial Integrity Audit (F01–F07 & Regressions)

Independently executed via live `esbuild`-bundled TypeScript modules in [financial-verification.json](financial-verification.json) and actual React/jsdom `ExportPortfolio` click handlers in [export-verification.json](export-verification.json).

| ID | Area | Independent Result | Observed Evidence |
|---|---|---|---|
| **F01** | Broker reconciliation | **PASS** | Omitted `JPL` flagged `missing_from_snapshot` (rows preserved at 2, active indexes `[1]`, active value `₹1,200`). Repeated sync is idempotent (`count: 2`, `absentSinceSyncAt` preserved). Complete empty snapshot flags 2/2 (`active: 0`). Partial snapshot flags `0`. Reappearing `JPL` clears `absentSinceSyncAt`. Venue-scoped `NSE` sync leaves `BSE` row `"present"`. |
| **F02** | Missing market prices & dates | **PASS (minor hardening note)** | Insert without `lastPrice`/`acquiredOn` sets `cmp: 0, priceKnown: false, entryDate: "", acquisitionDateKnown: false`, `pricedCount: 0, unpricedCount: 1`. Update without `lastPrice` preserves prior valid `cmp: 120`. *Note (`P102-F3`):* if a stale/corrupted row somehow carries positive `cmp: 100` alongside `broker.priceKnown: false`, `portfolioTotals` still returns `valueInr: 1000, pricedCount: 1`. |
| **F03** | Unknown acquisition cost | **PASS (minor note)** | All 3 adapters (`groww`, `zerodha`, `upstox`) emit `averagePrice: null, costKnown: false` for `average_price: 0` and omit `lastPrice: 0`. `portfolioTotals` returns `investedInr: null, pricePnlInr: null, valueInr: 1200, unknownCostCount: 1` (vs confirmed zero `costKnown: true` → `investedInr: 0, pricePnlInr: 1200`). Mixed lot excludes unknown cost from `investedInr`/`pricePnlInr` while retaining `valueInr: 2400`. History returns `null`. *Note (`P102-F4`, P3):* a later sync supplying `costKnown: false` overwrites a previously known `entryPrice: 100` to `0 / costKnown: false` (safe against fabrication, loses prior basis). |
| **F04** | Transaction identity | **PARTIAL (`P102-F1`)** | Distinct Zerodha `tradeId`s `A` & `B` parse `2`, accept `2`; exact replay skips `2`; changed price (`100→105`) on `tradeId: A` emits `1` conflict (`accepted: 0`). **Reproduced defect `P102-F1` (P2):** when an open row (`Active`) and a closed row (`Sold Profit`) share the same `tradeId` (`T1`), `fillKey` intercepts the closed row before open→closed matching (`src/lib/portfolio/positions.ts:134-146`), emitting `conflicting-revision`, dropping the closed sale from `closedIndexes`, and leaving the open lot **Active** — contradicting lines `218–221`. |
| **F05** | Partial sales | **PARTIAL (`P102-F2`, `P102-F5`)** | Linked `10 − 4` computes `remainingQty: 6, issues: []`; linked `10 − 4 − 6` marks `superseded`; repeated identical linked sale deduplicates to `remainingQty: 6`; unlinked `10 + 4` flags `ambiguous-overlap` without blind subtraction. **Defects:** (a) **`P102-F2` (P2):** `src/pages/Index.tsx:1336-1345` omits `effectiveQuantities` on `<PortfolioTable />`, so the default Holdings tab displays `10` shares while KPI cards, All positions, and reconciled Export show `6`; (b) **`P102-F5` (P2/L):** linked over-closure `10 − 12` keeps open `10` in `activeIndexes` (plus closed `12` in `closedIndexes`) and displays `"unlinked partial sale overlap"` (`Index.tsx:681`). |
| **F06** | CSV & XLSX exports | **PARTIAL (`P102-F3`)** | Verified live via actual `ExportPortfolio` button handlers: `HEROMOTORS` duplicate exports **1 row** (`₹1,200`) in Reconciled CSV/XLSX and **2 rows** in Raw (2nd marked `Counted: No`, `Exclusion Reason: Duplicate of another stored row`). Unknown zero cost leaves `Entry Price`, `Invested Value`, and `P&L` blank with `Cost Status: Unknown`. **Reproduced defects `P102-F3` (P2):** (a) `unlinkedAmbiguousOverlap` (`open 10 + closed 4`) exports **both** rows in Reconciled CSV/XLSX with `Counted: Yes`, `Exclusion Reason: ""`, and zero ambiguity disclosure (`ambiguous-overlap` missing from `ISSUE_REASON` and `excludedRefs`); (b) `stalePositiveCmpPriceKnownFalse` (`cmp: 100`, `priceKnown: false`) exports `"Price Status": "Unknown"` next to `"Current/Final Value": 1000, "P&L": 0, "Coverage": "INR reference value"`. Rounding probe (`100.125→120.455 × 3`) reconciled to `0.0000` drift. |
| **F07** | F&O transaction integrity | **PASS** | `fnoResult` returns `gross/net: null, side: "Unknown", availability: "Confirm direction"` when direction missing, `+500/+485` for `long`, `−500/−515` for `short`. Confirmed `src/pages/Index.tsx:766-778` constructs `dayExcluded` **after** `fnoTodayExcluded` loop and sets `partialDay = true` when `fnoTodayExcluded.length > 0`. |
| **G** | Original regressions | **PASS** | `HEROMOTORS` normalized duplicate → `active: [0], closed: [], issues: ["duplicate"]`, reimport `skipped: 1`. `JPL` complete closure → `active: [], closed: [1], issues: ["superseded"]`. |

Additional adversarial probes confirmed: USD `2 × $120 × ₹80 = ₹19,200` (`pricePnlInr: 3200`, `fxPnlInr: 0` at `fxAtCost: 80`, `1000` at `85`), missing FX sets `incomplete: true, usdExposureInr: null`, and missing cost on closed sale returns `realisedPnlInr: null`.

---

## 5. Security Audit

Supporting evidence: [npm-audit-fresh.json](npm-audit-fresh.json), [security-probe.json](security-probe.json), [security-verification.json](security-verification.json).

- **Fresh `npm audit`:** **2 total (`0 critical, 0 high, 2 moderate, 0 low`)**, down from Phase 10's 45 (`5 critical, 17 high, 22 moderate, 1 low`).
- **Remaining 2 moderate findings:** `@tailwindcss/typography@0.5.20` pins exact nested `postcss-selector-parser@6.0.10` (`node_modules/@tailwindcss/typography/node_modules/postcss-selector-parser`; top-level copy is patched `6.1.6`). Advisories `GHSA-rj75-hqrm-r3gf` and `GHSA-67xj-gfww-g738` (quadratic CSS selector parsing). Verified **`0` occurrences in `dist/assets/`** — strictly build-time only, never exposed to untrusted input or runtime. `npm audit fix --force` proposes a SemVer-major downgrade to `@tailwindcss/typography@0.5.4`; **rejected** as accepted residual risk pending upstream bump.
- **SheetJS `xlsx`:** Confirmed `package.json` spec `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`, installed `0.20.3`, license `Apache-2.0`, lockfile integrity `sha512-oLDq3jw7AcLqKWH2AhCpVTZl8mf6X2YReP+Neh0SJUzV/BdZYjth94tG5toiMB1PPrYtxOCfaoUCkvtuH+3AJA==`, emitted chunk `xlsx-BGhuli8m.js`. Live browser verified Groww XLSX (`1 Trade`), Zerodha CSV (`2 Trades`), and spoofed XLSX rejection.
- **`workbookGuard.ts`:** Independently verified 1 valid XLSX accepted and 11 malformed/oversized/ZIP64/spoofed inputs rejected. **Minor hardening gaps (`P102-S2`, P3):** `compSize === 0` with `24 MB` uncompressed skips the compression-ratio check (`workbookGuard.ts:100`, still capped at 25 MB); CSV NUL byte check stops at 4,096 bytes (`workbookGuard.ts:141`).
- **`functions/api/_lib/log.ts`:** Verified Bearer, Basic, `?token=`, `&api_key=`, `AIza...`, `gsk_...`, and JWT redaction plus object-key dropping via `REDACT_KEY`. **Reproduced bypass (`P102-S1`, P2):** inside non-sensitive free-text keys (`detailA`, `detailB`), `client_secret=TOP_SECRET_VALUE`, `api_secret=SECOND_SECRET`, and `accessToken=CAMEL_SECRET_999` were **not** redacted (`\bsecret=` fails after `_`; camelCase `accessToken` lacks `_`). Error-code allowlisting for upstream errors remains recommended.
- **Carried-forward architectural items:** `S02` (edge WAF rate limits), `S03` (atomic OAuth state before `X02`), `S04` (`public/_headers` `unsafe-eval`), `S05` (CORS same-origin contract for `PATCH`/`DELETE`).
- **Build cleanliness:** `dist/assets/` contains 11 files, `0` `MarketCalendarQa` chunk hits, `0` `MarketCalendarQa` content hits, `0` `postcss-selector-parser` hits.

---

## 6. Accessibility Results

Supporting evidence: [accessibility-verification.json](accessibility-verification.json), [browser/runtime.json](browser/runtime.json), and rendered PNGs under `docs/audits/phase10.2/browser/` and `docs/audits/phase10.1/browser/`.

- **A01 Dark-theme focus contrast — PASS:** Approved `2px solid rgba(0, 96, 226, 0.7)` stroke preserved with dark-only opaque `#E8EEF8` halo. Independently recomputed WCAG 2.2 SC 1.4.11 contrast ratios:
  - Light resting (`#FFFFFF`): **3.23:1** · Light highlighted (`#F2F5FA`): **3.06:1**
  - Dark resting (`#0F1630`): halo **15.30:1**, blue-over-halo (`rgb(70,139,233)`) **5.20:1** *(was 2.20:1)*
  - Dark highlighted (`#172042`): halo **13.63:1**, blue-over-halo (`rgb(70,139,233)`) **4.64:1** *(was 2.05:1)*
  - Internal halo-vs-blue ratio: `2.94:1` (both layers independently clear `3:1` against row backgrounds).
  - Visually confirmed on dark scroller (`z-index: 4`), sort button, **and** newly captured [dark-focus-selected-row.png](browser/dark-focus-selected-row.png) (checked checkbox on `#172042` row).
- **Keyboard, zoom & motion — PASS:** `Ctrl+K`, `Tab` (`tabMoved: true`), `Shift+Tab`, `Escape` focus return confirmed at real Chrome 200% zoom (`1440 → 720 CSS px @ DPR 2`); `refreshAnim: "none"` under `prefers-reduced-motion: reduce`.
- **Responsive matrix — PASS:** **210/210 visits** (15 destinations × 2 themes × 6 widths `[320, 390, 768, 1024, 1440, 1920]` + 200% zoom): `0` page overflow, `0` main overflow, `0` clipped cards, `0` controls `<24px`, `0` missing tokens.
- **All 6 accent presets — PASS:** 12/12 samples (`Ember`, `Teal`, `Emerald`, `Violet`, `Rose`, `Steel blue` × light/dark) produce distinct `--primary` values while `--profit`, `--loss`, `--warning`, and `openBorder` (`rgb(0, 112, 214)`) stay invariant.
- **CVD & device limitations — NOT VERIFIED:** Browser-simulated dark Holdings CVD captures (Phase 10.1) remain readable via explicit `+`/`−` signs and text pills. Fresh Phase 10.2 dark Market Calendar CVD captures ([cvd-protan-dark-calendar.png](browser/cvd-protan-dark-calendar.png), [cvd-deutan-dark-calendar.png](browser/cvd-deutan-dark-calendar.png), [cvd-tritan-dark-calendar.png](browser/cvd-tritan-dark-calendar.png)) show **loading skeleton / offline 503 banner only** (not populated heatmap cells) — therefore populated heatmap CVD, chart series CVD, OS High Contrast mode (`X04`), physical iOS/Android devices, and NVDA/VoiceOver screen readers (`X03`) remain **NOT VERIFIED**.

---

## 7. Engineering Verification

Supporting evidence: [engineering-verification.json](engineering-verification.json), `docs/audits/phase10.2/p102-tests.{json,log}`, `docs/audits/phase10.2/p102-build.log`, `.zf/7a-rules-DPVQeB/results.json`, `.zf/7a-migration-TyoTv1/results.json`.

| Check | Exit | Independent Result |
|---|---:|---|
| `npx tsc -p tsconfig.app.json --noEmit` | 0 | **PASS** |
| `npx tsc -p tsconfig.functions.json --noEmit` | 0 | **PASS** |
| `npm run lint` | 0 | **PASS** (0 warnings) |
| `node --test local/vite-config.test.mjs` | 0 | **PASS** (18/18) |
| Integrated Vitest (`--maxWorkers=3`, 522.70s) | 0 | **PASS** — 169 active passed, 3 emulator files skipped (172 files); **1,950 passed, 0 failed, 27 skipped** (1,977 total). `PriceAlerts.test.tsx`: **6/6 in 1.46s**. |
| `npm run test:rules` | 0 | **PASS** — **22/22** |
| `npm run test:migration` | 0 | **PASS*** — **4 passed, 1 skipped** (`X01`) |
| `npm run build` (Vite `6.4.6`, synthetic 39-char env) | 0 | **PASS** — `32.68s`, `STALE_BROWSERSLIST: false`, `0` QA chunk/content hits. Benign notices: `zod/v4` `@__PURE__` comment position, `lightweight-charts` static+dynamic import, 3 chunks `>500 kB` (`Index` 1,482.04 kB, `firestore` 549.36 kB, `xlsx` 500.06 kB — `E02`). |
| `openspec validate --all --strict --no-interactive` | 1 | **PARTIAL (`P102-G1`)** — **4 passed** (`phase6b-completeness`, `phase91-visual-corrections`, `phase92-table-surfaces`, `v2-dashboard-restoration`), **6 failed** (legacy changes lacking delta specs: `c2-production-integration`, `fno-direction-costs`, `phase6a-integrity`, `phase7a-remediation`, `zf005-design-governance`, `zf007b-shell`). |

**Disjoint test total:** **1,976 passed, 0 failed, 1 documented external skip (`X01`)**.  
**All 27 Vitest skipped tests classified:** 22 in `src/lib/firestore.rules.test.ts` (all passed in `test:rules`), 3 in `src/lib/migration/firestoreImport.emulator.test.ts` (all passed in `test:migration`), 2 in `src/lib/migration/authImport.emulator.test.ts` (1 passed, 1 skipped `X01` in `test:migration`).  
**Test warnings (decoded as UTF-16LE):** `281` React `act(...)` warnings, `4` missing Description warnings (`E04`), `0` Recharts warnings in Vitest.

---

## 8. Browser & Visual Preservation Results

Supporting evidence: [browser-verification.json](browser-verification.json), [browser/runtime.json](browser/runtime.json).

- **Independent Phase 10.2 browser run (`phase9 0`):** All 15 destinations × 2 themes × 6 widths + 200% real Chrome zoom (**210 visits**), loopback origins only (`127.0.0.1:5197`, `9099`, `8188`), **0 blocked origins**, **0 uncaught page errors**.
- **Disabled-service HTTP 503s:** 154 expected offline responses (`/api/access` 1, `/api/brokers/connections` 1, `/api/quotes` 15, `/api/candles` 63, `/api/index-history` 32, `/api/news` 14, `/api/ai` 14, `/api/brokers/providers` 14). Console counts: `{ info: 1, error: 200, warning: 43 }`.
- **All 43 console warnings classified:** `1×` deprecated `<meta name="apple-mobile-web-app-capable">` tag; `42×` benign Recharts fixed-dimension message (`The width(130) and height(130) are both fixed numbers, maybe you don't need to use a ResponsiveContainer`). Zero `width(-1)`/`height(-1)` errors.
- **Visual baseline preservation:** Phase 9.1 and 9.2 1440px overview hashes match identically (`light: d2e96ae53f5a`, `dark: 1fd160a56660`). Phase 10.1/10.2 fresh emulator captures differ in file hash because the fresh seed has 2 active equities (`ZFALPHA`, `ZFBETA`) whereas Phase 9.2 final PNGs had 2 additional imported unpriced rows. Visual inspection confirms layout, spacing, typography, opaque pinned cells, borders, shadows, and accents match the approved Phase 9.2 design unchanged (only the authorized A01 dark-mode focus halo added).

---

## 9. Repository Preservation

Supporting evidence: [repository-preservation.json](repository-preservation.json).

- **Branch:** `release/zenfolio-c2` (matches expected) · **HEAD:** `d884a58729435e906b24c9399b264dc665ff2c46` (matches expected).
- **Staging area:** **Empty** (`git diff --cached --name-only` returned no paths). Zero commits, pushes, merges, or deployments performed.
- **Hash preservation:** **220/220** recovered paths present (`18` changed — all authorized Phase 10.1 edits); **2,127/2,127** baseline SHA-256 paths present (`36` changed — all authorized Phase 10.1 edits); **0** Phase 10 audit files modified; **0** application/test/config files modified in Phase 10.2.
- **Missing historical manifest:** `.zf/8a-vite-final-approved.json` (plus companion `.zf/8a-vite-paths.txt` and `.zf/8a-vite-tree.txt` referenced in `docs/HANDOFF.md:84`) is confirmed **absent** from the worktree, `.zf/`, `docs/`, and Git history. It was **not** fabricated or reconstructed. **Consequence:** historical 164-path exclusion membership cannot be independently recertified prior to future staging or committing.

---

## 10. External Verification & Owner-Gated Items

Supporting evidence: [external-verification.json](external-verification.json).

| ID | Item | Classification | Summary & Requirement |
|---|---|---|---|
| **X01** | Imported-password Auth sign-in (`bcrypt`) | **OWNER ACTION REQUIRED** | Emulator proves Admin `importUsers` shape only (`authImport.emulator.test.ts:75` skipped). Rehearse with a synthetic account in an isolated Firebase staging project before relying on migrated passwords; keep reset fallback plan B. |
| **X02** | Live broker integrations | **OWNER ACTION REQUIRED** | Providers fail closed. Requires authorized credentials, registered sandboxes, licensing, and `S03` fix before enablement. |
| **X03** | Physical iOS/Android & screen readers | **NOT VERIFIED** | Chromium desktop + simulated phone/zoom only. Validate real iOS/Android touch, safe-area dock, keyboard, and NVDA/VoiceOver. |
| **X04** | Complete CVD & High Contrast | **NOT VERIFIED** | Holdings dark CVD passed via signs/labels; populated Calendar heatmap CVD, chart series CVD, and OS High Contrast mode remain unverified. |
| **RESIDUAL-DEPS** | `@tailwindcss/typography` → `postcss-selector-parser@6.0.10` | **ACCEPTED RESIDUAL RISK** | 2 moderate, build-time only, `0` hits in `dist/assets/`. |
| **MANIFEST-164** | `.zf/8a-vite-final-approved.json` | **OWNER ACTION REQUIRED** | Absent from repo and Git history; requires archival recovery or explicit owner sign-off before any staging/commit. |

---

## 11. Residual Risks & Prioritized Recommended Fixes (for Owner-Authorized Phase 10.3)

1. **Fix `P102-F1` (P2, latent P1):** In `src/lib/portfolio/positions.ts:134-146`, allow an open lot and its matching closed row sharing the same `tradeId` to reconcile via open→closed `superseded` matching instead of emitting `conflicting-revision` and retaining the open lot Active. Confirm whether any broker/statement format reuses buy `tradeId`s on closed rows.
2. **Fix `P102-F2` (P2):** Pass `effectiveQuantities={lotCheck.effectiveQuantities}` from `src/pages/Index.tsx:1336` into `<PortfolioTable />` so the default Holdings tab matches KPI cards, All positions, and reconciled CSV/XLSX (`6` vs `10`).
3. **Fix `P102-F3` (P2):** Add `"ambiguous-overlap"` disclosure (without silent exclusion or blind subtraction) to `ExportPortfolio.tsx` `ISSUE_REASON`/`Coverage` and `Index.tsx`; check `broker?.priceKnown !== false` in `ExportPortfolio.tsx:66`, `valuation.ts:340`, and `PortfolioTable.tsx:257`.
4. **Fix `P102-F5` (P2/L):** Clarify `Index.tsx:681` notice wording when over-closure is **linked** (not unlinked), and consider explicit review state for over-closed lots.
5. **Fix `P102-S1` (P2) & `P102-S2` (P3):** Broaden `redactString` in `functions/api/_lib/log.ts:27-33` to scrub `client_secret=`, `api_secret=`, and camelCase `accessToken=`/`apiKey=`, plus allowlist upstream error codes; tighten `workbookGuard.ts:100` (`totalCompressed === 0 && totalUncompressed > 0`) and scan full CSV or bounded chunk for NUL bytes.
6. **Disposition `P102-G1` (P2):** Either archive/add `skip_specs: true` (if appropriate) to the 6 pre-existing legacy OpenSpec changes, or document an owner-approved scope limitation for `--all`.
7. **Carry forward:** `P102-F4` (broker unknown cost overwriting prior known cost), `S02–S05`, `P01–P04`, `P06`, `E02` (chunk sizes), `E04` (`act`/Description warnings), `E05` (Recharts fixed `130×130` `ResponsiveContainer` + deprecated meta tag), and external items `X01–X04` + missing 164-path manifest.

---

## 12. Evidence Index

- [INDEPENDENT-ACCEPTANCE.md](INDEPENDENT-ACCEPTANCE.md) (this report)
- [acceptance-score.json](acceptance-score.json)
- [financial-verification.json](financial-verification.json)
- [export-verification.json](export-verification.json)
- [security-verification.json](security-verification.json)
- [npm-audit-fresh.json](npm-audit-fresh.json)
- [security-probe.json](security-probe.json)
- [accessibility-verification.json](accessibility-verification.json)
- [engineering-verification.json](engineering-verification.json)
- [browser-verification.json](browser-verification.json)
- [repository-preservation.json](repository-preservation.json)
- [external-verification.json](external-verification.json)
- [check.mjs](check.mjs) · `browser/runtime.json` · `browser/results.json` · `browser/*.png`
- `p102-tests.json` · `p102-tests.log` · `p102-build.log` · `.zf/7a-rules-DPVQeB/results.json` · `.zf/7a-migration-TyoTv1/results.json`

---

## 13. Final Recommendation

**Hold release preparation.** Authorize a small, targeted **Phase 10.3** patch (estimated 5–6 files) to close `P102-F1`, `P102-F2`, `P102-F3`, `P102-F5`, `P102-S1`, and optionally `P102-S2`/`P102-G1`, followed by a quick targeted re-verification. Keep external items `X01` (staging Auth rehearsal), `X02` (live broker credentials/licensing + `S03`), `X03` (physical devices/AT), `X04` (populated Calendar CVD + High Contrast), and missing `.zf/8a-vite-final-approved.json` gated by explicit owner decisions prior to any affected rollout, staging, or release authorization.

*No release readiness claim, commit, push, merge, or deployment is made or authorized by this report.*
