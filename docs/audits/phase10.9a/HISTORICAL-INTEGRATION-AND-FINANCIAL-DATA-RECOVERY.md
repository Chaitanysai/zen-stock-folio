# Phase 10.9A — Historical Integration & Financial Data Recovery

**Project:** ZenFolio V2  
**Repository:** `E:/workspace/ZenFolio-V2-Release` (`release/zenfolio-c2`, HEAD `d884a58729435e906b24c9399b264dc665ff2c46`)  
**Historical comparison baseline:** `cdd1f44a1bd8fb4699920425a70f873f953f5c64`  
**Mode:** Strictly read-only forensic investigation (zero source/test/config/spec edits; zero DB writes; zero Git staging/commit/push/merge)  
**Date:** 2026-12-24  
**Decision gate:** **`B. PARTIAL HISTORICAL RECOVERY`**

---

## A. Executive summary

Complete **historical source code** and key design/audit documents were recovered locally across Git history, worktrees, and sibling folders (`cdd1f44`, `obsidian` pre-`7388ae7`, `feat/indmoney-sync` at `16cd88e`, `integration/zenfolio-c2` at `adc0233`, the Nov 3 active-vs-historical spec, and the Nov 18 INDmoney production mapping audit).

However, **zero genuine historical broker statements (CSV/XLSX), zero captured live broker holdings/trade-book API payloads, zero Firestore/IndexedDB exports, and zero historical sync logs** exist in the authorized local project roots. Therefore, **real-data financial replay is `UNAVAILABLE`**. No synthetic fixture was substituted as real historical data.

Crucially, side-by-side source inspection proves that **rolling back to `cdd1f44` would NOT fix ZenFolio's financial issues**: every major historical failure (`F108-01` through `F108-04`, fabricated today's date in `manual.ts` and `syncPlan.ts`, `VOID` coerced to `Active`/closed, missing `'entry price'` alias in statement import, no partial-sale subtraction on `JPL`, no deduplication on `HEROMOTORS`, no ambiguity quarantine on `TWIN`, and no `tradeId`/account isolation) already existed in `cdd1f44` (and in `syncPlan.ts` word-for-word). The sole Phase 10.8 finding absent in `cdd1f44` is `F108-05`, because `cdd1f44` had no `tradeId` conflict resolution at all.

---

## B. Previous implementation inventory

Five application lineages were located (see `previous-application-inventory.json`):

1. **`app-indmoney-branch`** (`E:/Projects/Zen-Stock-Folio/app`, `feat/indmoney-sync`, HEAD `16cd88ea3e268bf002891566ca4b1b517b293bb8`) — pre-merge INDmoney FIFO sync branch; lacks `positions.ts`, `statementImport.ts`, `brokerImport.ts`.
2. **`app-obsidian-pre-7388ae7`** (`E:/Projects/Zen-Stock-Folio/worktrees/obsidian`) — earlier Nov 3 snapshot prior to Groww Scrip Level dedup (`7388ae7`). Hashes: `positions.ts` `c0213b815b0f`, `statementImport.ts` `e698a3ad95df`, `brokerImport.ts` `e6ab35e5fcae`.
3. **`app-main-cdd1f44`** (`cdd1f44a1bd8fb4699920425a70f873f953f5c64`; identical financial module hashes in `market-calendar-repair`, `ui-ux-refinement`, `indmoney-obsidian`, `zenfolio-enterprise-ui-redesign`: `positions.ts` `155c066724f0`, `statementImport.ts` `6473fecae911`, `brokerImport.ts` `c50c9fe25996`) — last pre-C2 main-lineage application (2026-12-19).
4. **`app-c2-integration`** (`E:/workspace/ZenFolio-V2-Integration`, `integration/zenfolio-c2`, HEAD `adc0233`) — orphan C2 baseline promoted by `b37a98a`.
5. **`app-v2-release-current`** (`E:/workspace/ZenFolio-V2-Release`, `release/zenfolio-c2`, HEAD `d884a58` + uncommitted Phase 9/10/10.5/10.7 changes) — V2 lot reconciliation + Phase 10.7 `transactionContract.ts`.

---

## C. Historical source recovery

- **Git refs:** `release/zenfolio-c2` (`d884a58`), `origin/main` (`cb07b83`, empty diff vs `d884a58`), `integration/zenfolio-c2` (`adc0233`), `cdd1f44` (historical baseline), no Git tags. Details in `git-history-analysis.md`.
- **11 `cdd1f44` modules** extracted read-only to `%TEMP%/zf109a/legacy/` with full SHA-256 hashes recorded in `historical-source-inventory.json`.
- **12 archives/patches/bundles** inventoried without extraction over the repository (`historical-archive-inventory.json`): `phase10.3-evidence.zip` (49 entries, SHA-256 `6917ac86...`), `phase10.4-evidence.zip` (91 entries, SHA-256 `77d228b2...`), 8 `assistzf-b1` patches (`assistzf-b1-final.patch` and `stage5b.patch` are byte-identical SHA-256 `0457cf38...`), `ui-ux-preserved-20261109-171422-uncommitted.patch` (SHA-256 `7e61cff6...`), and `_worker.bundle` (SHA-256 `88b47698...`).
- **Specs & audit docs recovered:** `cdd1f44:docs/superpowers/specs/2026-11-03-active-vs-historical-portfolio-design.md` and `E:/Projects/Zen-Stock-Folio/ZENFOLIO-INDMONEY-PRODUCTION-MAPPING-AUDIT.md` (2026-11-18).

---

## D. Historical broker integration inventory

Details in `broker-statement-inventory.json` and `historical-sync-inventory.json`:

| Broker | Historical parser | V2 parser | Real statements on disk | Live payload captured |
|---|---|---|---|---|
| Groww | Yes (`statementImport.ts`, `brokerImport.ts`) | Yes | **0** (synthetic unit fixtures only) | No |
| Zerodha | Yes (`statementImport.ts`, `brokerImport.ts`) | Yes | **0** (synthetic unit fixtures only) | No |
| INDmoney | Yes (`syncPlan.ts`, `fifo.ts`) | Yes | **0** | **No** (`GET /user/profile` only on `2026-11-01`) |
| Upstox | Header aliases only | Header aliases only | **0** | No |
| Dhan | Header aliases only | Header aliases only | **0** | No |

**Critical INDmoney discovery** (`ZENFOLIO-INDMONEY-PRODUCTION-MAPPING-AUDIT.md`, `2026-11-18`):
- Holdings and trade-book payloads were **never** successfully captured or parsed from a live INDstocks response.
- Documented holdings shape omits `exchange`, and documented trade-book shape omits `symbol`, `exchange`, and `side` — yet `indstocks.ts` requires all three and fails closed.
- Unit tests injected undocumented fields (`exchange`, `symbol`, `transaction_type`).
- `ISIN` is parsed by `indstocks.ts` (`NormalizedHolding.isin`) but omitted when `syncPlan.ts` constructs open rows.

---

## E. Historical financial data recovery

Pruned scan across all 6 authorized project roots found **12 archives**, **33 non-audit candidate data files**, **96 audit-generated data files**, and **1 excluded sensitive backup** (`historical-financial-data-inventory.json`, `historical-portfolio-snapshots.json`):

- **Real broker statements / snapshots / sync logs recovered:** **0**.
- **Synthetic fixtures recovered (NOT real history):**
  - `DS-SYN-MIG-01`: `scripts/migration/fixtures/synthetic-fixture.json` (32 copies, SHA-256 `64ae6b59...`, 3,027 bytes).
  - `DS-SYN-QA-01`: `E:/Projects/Zen-Stock-Folio/worktrees/ui-ux-refinement/ledger-qa.local/fixture.json` (14 synthetic equity, 5 F&O, SHA-256 `407e73b6...`, 6,575 bytes).
- **Excluded without reading/hashing:** `DS-EXCL-DB-01` (`E:/Projects/Zen-Stock-Folio/app/db_cluster-21-10-2026@15-06-23.backup.gz`). Predates the Nov 1–3 `positions.ts`/`statementImport.ts` lineage and was excluded to avoid touching user data or credentials without explicit owner authorization.

---

## F. Historical transaction model

Comparison in `historical-transaction-schema.json`:

- **`cdd1f44` (`src/data/sampleData.ts`):** `entryDate?: string`, `entryPrice: number | null`, `status: "Active" | "Sold Profit" | "Sold Loss" | "Sold"`, sources `manual | indmoney | groww | zerodha`, fields `statementFingerprint`, `brokerRef`, `isin`, `statementPnl`. Lacked `tradeId`, `orderId`, `lotId`, `parentLotId`, `statementId`, `acquisitionDateKnown`, `importedAt`, `rawStatus`, runtime status allowlist, and direction/lifecycle separation.
- **V2 Phase 10.7 (`sampleData.ts` + `transactionContract.ts`):** Retains optional `entryDate`, uses `costKnown` flag for unknown zero cost, validates `status` against exact token allowlist (preserving invalid stored rows with `rawStatus`), separates orthogonal `Direction` (`BUY`/`SELL`/`UNKNOWN`) and `Lifecycle` (`ACTIVE`/`CLOSED`/`CANCELLED`/`REJECTED`/`REVERSED`/`PENDING`/`INVALID`), adds `upstox`, full trade/lot identity fields, and provenance (`acquisitionDateKnown`, `importedAt`, `rawStatus`, `statementPnl`).

---

## G. Previous integration architecture

Full pipeline trace in `historical-integration-architecture.md`. Key structural characteristics of `cdd1f44`:
- `ImportTradesDialog.tsx` tried `parseStatementSheets` (`defval: ""`) first and fell back to `sheet_to_json` (without `defval: ""`) → `csvImport.parseRows` (`Object.keys(data[0])`) only when `lots.length === 0 && sheets.length === 0`.
- `manual.ts` and `syncPlan.ts` both defaulted missing dates to today's date.
- `brokerImport.ts` performed full-source replacement using content fingerprints + order-dependent occurrence suffixes.
- `positions.ts` grouped rows by `source:market:ticker` with additive sums only — no lot subtraction, no deduplication, no account isolation, and no ambiguity or status quarantine.
- `fifo.ts` ran only for INDmoney API sync (`syncPlan.ts`).

---

## H. Historical runtime behaviour

Runtime execution comparison from `docs/audits/phase10.7a/legacy-v2-results.json` (**synthetic fixtures only**, summarized in `historical-runtime-verification.json`):
- `cdd1f44` **failed** `JPL` partial closure (`MV ₹1,200`, `remainingQty 10` instead of `6`/`₹720`), `HEROMOTORS` duplicate (`MV ₹2,400`, `20` instead of `10`/`₹1,200`), `TWIN` ambiguity (`MV ₹2,400` open alongside closed sale), and stored `VOID` (`MV ₹2,400`, `realised ₹240` instead of `₹1,920`/`₹120`).
- `cdd1f44` avoided `F106-01`'s dropped-row split only because its statement-first router captured the template CSV (losing `entryPrice` and ignoring `Status`, producing `MV ₹1,200`, `realised ₹0` on both orders).
- V2 (post-Phase 10.7, verified in Phase 10.8) passed `1,220/1,220` independent Mulberry32 runs with zero conservation violations and exact Phase 10.5 reproduction (`₹5,570` / `₹3,600` / `+₹770` / `+₹1,320` / `₹2,090`).

---

## I. Historical versus V2 comparison

Detailed table in `legacy-v2-component-comparison.json`. Every V2 financial engine component (`positions.ts`, `valuation.ts`, `transactionContract.ts`, `brokers/merge.ts`, `ExportPortfolio.tsx`, `PnlCharts.tsx`, `parseSnapshot.ts`, `statementImport.ts`) is strictly stronger than `cdd1f44` on lot reconciliation, conservation, identity, provenance, and status safety. Only narrow upstream adapters (`csvImport.ts`, `ImportTradesDialog.tsx`, `manual.ts`, `syncPlan.ts`) need targeted P2 hardening.

---

## J. Real historical financial replay

**`UNAVAILABLE_NO_REAL_HISTORICAL_DATA`** (`historical-financial-replay.json`). Zero genuine historical broker statements or accessible snapshots exist locally to replay.

An independent synthetic benchmark comparison (`independent-financial-comparison.json`) is provided strictly as a regression reference — **not** as real historical evidence. That comparison also confirms Phase 10.8's `NODATE` `₹240` realised P&L breakdown (`₹120` dated linked `JPL` + `₹120` self-contained closed `NODATE` row, `entryPrice: 100`, `exitPrice: 130`, `qty: 4`, `exitDate: 2026-01-04`, zero fabricated `entryDate`, zero allocation edge, `NODATE` opening excluded).

---

## K. Phase 10.8 defect comparison (`F108-01`–`F108-05`)

Detailed evidence in `phase108-historical-comparison.json`:

| ID | Severity | Finding | Status in `cdd1f44` | Exact `cdd1f44` evidence |
|---|---|---|---|---|
| `F108-01` | P2 | Duplicate identical CSV headers overwrite values | **Same defect** | `csvImport.ts:103-118` overwrote `mapped[field]`; didn't catch alias collisions either (`V2` overwrites at `csvImport.ts:378`). |
| `F108-02` | P2 | Template CSV with `ISIN` misrouted to statement parser | **Different but unsafe** | `ImportTradesDialog.tsx:200-225` ran statement-first, parsing template+`ISIN` as `source: null` and ignoring `Status` (`V2`: `ImportTradesDialog.tsx:28-34`). |
| `F108-03` | P2 | Contradictory `"Sold Profit"`/`"Sold Loss"` labels accepted | **Worse in legacy** | `csvImport.ts:69-75` mapped `"sold"`/`"closed"`/`"exit"` to `"Sold Profit"`, defaulted `VOID` to `"Active"`, zero price-vs-label check. |
| `F108-04` | P2 | `syncPlan.ts` overwrites invalid status & labels break-even `"Sold Profit"` | **Identical word-for-word** | `syncPlan.ts:253` (`!isOpen(row)`) and `syncPlan.ts:384` (`>=` → `"Sold Profit"`); both also omit `ISIN`. |
| `F108-05` | P2 | Pre-stored conflicting opening `tradeId`s depend on order | **Not evaluable (absent)** | Legacy had no `tradeId` field or conflict detection; `brokerImport.ts` used content fingerprints + order-dependent `#occurrence` suffixes. |

---

## L. Data quality and recovery assessment

See `historical-data-quality.json`, `recoverable-data-register.json`, `unavailable-data-register.json`, and `historical-record-provenance.json`.
- **Code & docs:** Recoverable and hashed.
- **Real financial records:** Unavailable locally (except uninspected `db_cluster-21-10-2026@15-06-23.backup.gz`, which predates Nov 1–3 financial modules).
- **Corporate actions, splits, bonuses, delistings, real F&O settlements, multi-currency statements, and sync logs:** Not available in authorized roots.

---

## M. Recovery recommendations

Full matrix in `recovery-recommendations.json`:
- **No full rollback.**
- **`RETAIN V2`:** `positions.ts`, `valuation.ts`, `transactionContract.ts`, `brokers/merge.ts`, `ExportPortfolio.tsx`, `parseSnapshot.ts`, `statementImport.ts` (validate against real statements once supplied).
- **`ADAPT` (for a future authorized Phase 10.9):** `csvImport.ts` (`F108-01`, `F108-03`), `ImportTradesDialog.tsx` (`F108-02`), `manual.ts` (`F108-03`), `syncPlan.ts` (`F108-04` + persist `ISIN`).
- **`RECOVER DATA`:** Collect real redacted broker statements and authorized INDstocks holdings/trade-book payload capture (`X02`).
- **`OWNER DECISION REQUIRED`:** `F108-05` pre-stored conflict policy, `brokerImport.ts` full-source replacement vs incremental import, `db_cluster-21-10-2026@15-06-23.backup.gz` inspection authorization, break-even/contradictory label policy, OpenSpec 6 historical failures, and `X01`/`X02`.
- **`NOT RECOVERABLE`:** Historical 164-path exclusion manifest.

---

## N. Financial integrity conclusions

1. Historical source evidence confirms V2 **did not** discard a superior reconciliation algorithm — it replaced an additive, non-deduplicating, non-quarantining engine (`cdd1f44`) with a demonstrably stronger lot-reconciliation engine.
2. However, **source code cannot substitute for real broker statements or live API payloads**. Because zero real historical datasets exist locally, real-world broker compatibility (especially INDmoney's uncaptured holdings/trade-book payloads and Upstox/Dhan formats) remains **NOT VERIFIED**.

---

## O. Repository preservation

Verified in `repository-preservation.json` (`2026-12-24T10:09:21.507Z`):
- Branch: `release/zenfolio-c2` (expected: `release/zenfolio-c2`)
- HEAD: `d884a58729435e906b24c9399b264dc665ff2c46` (matches expected)
- Staging area: **0** staged files
- `git status` count: `164`
- Recovered inventory: **`220/220`** (0 missing)
- Historical baseline: **`2,127/2,127`** (0 missing)
- Phase 10.7 scoped files: **`39`** verified unchanged since Phase 10.8 (`unexpectedChangesSincePhase108: []`)
- Phase 10.8 top-level files: **`44`** intact
- Historical 164-path exclusion manifest: explicitly `false` (unavailable)
- `preservationPass: true`

Only `docs/audits/phase10.9a/*` was added during Phase 10.9A.

---

## P. Decision gate & owner decisions required

**Decision gate: `B. PARTIAL HISTORICAL RECOVERY`**

Before any Phase 10.9 remediation begins, owner decisions are required on:
1. Whether to authorize a targeted Phase 10.9 patch for `F108-01`–`F108-04` plus `ISIN` persistence in `syncPlan.ts` (keeping V2's engine intact — no rollback).
2. Policy for `F108-05`: quarantine both conflicting pre-stored opening `tradeId` rows vs deterministic tie-break.
3. Policy for `brokerImport.ts`: keep V2 incremental `findDuplicateImports` vs restore legacy full-source replacement.
4. Policy for break-even sales (`"Sold"`) and contradictory `"Sold Profit"`/`"Sold Loss"` labels.
5. Whether to supply redacted real Groww/Zerodha/Upstox/Dhan statements and authorize an INDstocks live read-only holdings/trade-book payload capture (`X02`).
6. Whether to leave `db_cluster-21-10-2026@15-06-23.backup.gz` excluded or inspect it offline separately.
7. Resolution of the 6 historical OpenSpec strict validation failures (currently blocking repo-wide governance gate) and external items `X01`–`X04`.

**Stopped here as instructed. No Phase 10.9 implementation started.**
