# Phase 10.9F — Stage 1: Root-Cause Investigation & Remediation Plan

**Project:** ZenFolio V2  
**Repository:** `E:/workspace/ZenFolio-V2-Release` (`release/zenfolio-c2`, HEAD `d884a58729435e906b24c9399b264dc665ff2c46`)  
**Mode:** Strictly read-only investigation & planning (zero source/test/config/DB edits; zero Git staging/commit/push/merge)  
**Baseline audit:** `docs/audits/phase10.9e/INDEPENDENT-ACCEPTANCE.md` (**HOLD — 6 Pass, 3 Fail, 1 Partial**)  
**Date:** 2026-12-24

---

## Executive summary

Phase 10.9D fixed six findings cleanly (`R109C-01`, `R109C-02`, `R109C-04`, `R109C-06`, `F108-03`, `F108-05`) and reproduced the genuine Groww and Zerodha financial oracle exactly (`4/4` CSV/XLSX downloads matched). It failed independent acceptance due to **four High-severity adversarial gaps (`E01`–`E04`)** grouped into **two small, clean architectural clusters**:

1. **Cluster A — Header Schema Drift (`E03`, `E04`):** Three separate, drifting header normalization / alias / layout-classification implementations (`csvImport.ts:25-99`, `statementImport.ts:144-239`, and `classifyLayout`'s 5-term regex).
2. **Cluster B — Asymmetric / Incomplete Dual-Sheet Statement Validation (`E01`, `E02`):** `statementImport.ts` suppresses `Scrip Level` on instrument membership alone, corroborates open positions only from `detail.lots` (missing unpaired/excluded open summaries), and never checks `buyPrice * quantity ≈ buyValue` when both are supplied.

**No financial-engine rewrite is required.** `positions.ts`, `valuation.ts`, `brokers/merge.ts`, `transactionContract.ts`, `parseSnapshot.ts`, and `ExportPortfolio.tsx` all held cleanly under the recommended fail-closed **Option A** design.

---

## Blocker root causes

### E01 (High, `R109C-03`) — Groww opening balance disappears when trade detail is missing
- **Reproduced (`probes.json`, `negative-dialog.json`):** Deleting `Trade Level` row `399` (`missingOpenTrade` / `omitTrade`), zeroing its qty (`zeroOpenTrade`), or putting `#NUM!` in closing price (`badClosingPrice`) while keeping `Scrip Level` row `149` yields **`errors: 0, exclusions: 5, rows: 366, open: 0, qty: 0, mv: 0`** — losing `144` units (`₹14,561.28` MV) silently. Removing row `149` instead (`missingOpenControl`) rejects with `errors: 1`.
- **Root cause:** `src/lib/statementImport.ts:546-564` (`summarisedBy`) suppresses `Scrip Level` using instrument-level membership (`known.has("isin:INE012G01022")`), which closed rows `391` and `392` satisfy. `parseStatementSheets:688-700` then loops only over `detail.lots.filter(l => !l.closed)` and never checks the reverse difference against `summary.lots.filter(l => !l.closed)`.
- **Historical context:** `cdd1f44` had the same instrument-only `summarisedBy` (`7388ae7`) and zero open-balance corroboration.
- **Recommended fix (Option A — fail closed):** Assert symmetric ISIN/count matching between open `detail.lots` and open `summary.lots`; any missing, excluded, zeroed, or duplicate open detail row emits a blocking error naming the ISIN. *(Option B — persisting a separate `summary-open-unresolved` row with unknown date/cost — is documented as an owner policy choice in `e01-root-cause.json`.)*

### E02 (High, `R109C-05`) — Inconsistent unit price changes confirmed P&L by ₹144 without rejection
- **Reproduced (`probes.json` `pricePlusOne`, `negative-dialog.json` `alterPrice`):** Raising `E399` (`buyPrice`) from `152.44` to `153.44` while leaving `F399` (`21,951.36`), `I399` (`14,561.28`), `J399` (`-7,390.08`), and `Scrip Level` unchanged yields `errors: 0`, imported cost **`₹22,095.36`** vs reported **`₹21,951.36`**, and calculated unrealised **`-₹7,534.08`** vs reported **`-₹7,390.08`** (**`₹144.00` discrepancy**).
- **Root cause:** `lotsFromSheet:435-439` uses `buyPrice ?? (buyValue / qty)` without checking consistency when both exist. `parseStatementSheets:692-699` omits `lot.buyPrice * lot.quantity ≈ lot.buyValue` and `lot.buyPrice ≈ control.buyPrice`. `statementPreview:787` then exports `entryPrice: 153.44` alongside `statementCost: 21951.36`.
- **Empirical Groww measurement (`SAN-GROWW-TL-109C`):** Max `|buyPrice * qty - buyValue|` = **`1.455 × 10⁻¹¹`**, max `|sellPrice * qty - sellValue|` = **`1.455 × 10⁻¹¹`**, max `|(sellValue - buyValue) - realisedPnl|` = **`6.111 × 10⁻¹²`**, open diffs = **`0`**.
- **Recommended fix:** Add gross-leg math consistency checks (`<= ₹0.011` INR tolerance on lot totals; `<= ₹0.005` on corroborated Groww unit `buyPrice`) in `lotsFromSheet` and `parseStatementSheets`; fail closed / exclude inconsistent rows. Statements' gross P&L stays separate from charges.

### E03 (High, `F108-01`) — Conflicting transaction identity headers bypass duplicate validation
- **Reproduced (`probes.json` `headers`/`headerOrder.period`, `negative-dialog.json` `identity`/`punctuation`):**
  1. Template CSV `['Trade ID', 'Execution ID']` (`10`, `11`) accepts `tradeId: '10'` with `errors: 0` (`csvImport.ts:25-86` omits `'execution id'`, `'fill id'`, `'transaction id'`, `'trade no'`, `'trade number'`, `'order no'`, `'order number'`).
  2. Statement path `['Trade ID', 'Trade.ID']` (`10`, `11`) accepts `'10'`, while reversed `['Trade.ID', 'Trade ID']` accepts **`'11'`** — column-order-dependent! (`statementImport.ts:233-239` deletes `.` instead of replacing it with space and lacks space-collapsed lookup, turning `'Trade.ID'` into `'tradeid'`, missing `'trade id'` — same bug affects `'Buy.Value'`.)
- **Historical context:** `cdd1f44` lacked `tradeId`/`executionId` and had the same punctuation-deletion regex.
- **Recommended fix:** Share one pure `src/lib/portfolio/headerSchema.ts` converting `[._\-/:]+` to spaces with exact-then-collapsed lookup, shared identity/alias definitions, and pre-row duplicate/conflict rejection independent of column order.

### E04 (High, `F108-02`) — Equivalent sale-column alias turns a sold transaction into an active holding
- **Reproduced (`negative-dialog.json` `sell` vs `sale`):** Template + `'Sell Value' = 230` is rejected (`ambiguous`); changing only the header to `'Sale Value'` (a recognized synonym in `statementImport.ts:202`) classifies as `'template'` and **imports an `Active` ₹200 holding, dropping sale evidence**.
- **Root cause:** `csvImport.ts:92-99` (`classifyLayout`) uses a hard-coded 5-term regex instead of the shared alias dictionary, missing `'sale value'`, `'sold value'`, `'exit value'`, `'sell quantity'`, `'sold quantity'`, `'sale quantity'`, `'quantity sold'`, `'buy quantity'`, `'purchase quantity'`, `'transaction type'`, `'trade type'`, `'direction'`, etc. `parseEntries:283-290` silently ignores unknown columns and defaults to `status = 'Active'`.
- **Recommended fix:** Drive `classifyLayout` from `headerSchema.ts`'s shared `STATEMENT_ALIASES` dictionary AND fail closed in `parseEntries` on unrecognized sale/exit/direction headers (while keeping genuine `SAMPLE_CSV` with `Status`/`Exit Price`/`Exit Date` classified strictly as `'template'`).

---

## Protected fixes & financial oracle

- **Six protected Phase 10.9D fixes (`protected-regression-matrix.json`):** `R109C-01`, `R109C-02`, `R109C-04`, `R109C-06`, `F108-03`, `F108-05` — all anchored in `src/lib/statement109d.test.ts` (zero weakening/deletion allowed).
- **Protected oracle (`docs/audits/phase10.9e/oracle.json`, genuine unmodified workbooks only):** Groww gross realised `₹17,546.97`, Zerodha gross realised `-₹19,168.13`, combined `-₹1,621.16`, open cost `₹102,171.10`, MV `₹79,637.98`, unrealised `-₹22,533.12`, open qty `346` (`HEROMOTORS: 144`, `SILVERBEES: 122`, `TEMPSENS: 80`), `140/140` Groww cross-sheet ISIN matches.

---

## Stage 2 plan & permitted paths

See `stage2-implementation-plan.json`, `permitted-stage2-paths.json`, `adversarial-test-specification.json`, `export-impact-assessment.json`, and `stage3-independent-acceptance-plan.json`.

**Recommended minimal Stage 2 file scope (Option A):**
- `src/lib/portfolio/headerSchema.ts` *(new small shared helper)*
- `src/lib/portfolio/csvImport.ts`
- `src/lib/statementImport.ts`
- `src/lib/statement109d.test.ts`
- `src/lib/portfolio/csvImport.test.ts`
- *(Optional)* `src/lib/statementImport.test.ts`, `src/components/ImportTradesDialog.tsx` (messaging only)

Explicitly **untouched** under Option A: `positions.ts`, `valuation.ts`, `brokers/merge.ts`, `syncPlan.ts`, `ExportPortfolio.tsx`, `Index.tsx`, `src/styles/*`, `functions/*`, `package*.json`, `firestore.rules`, and existing historical OpenSpec changes.

---

## Repository preservation & stop condition

Verified in `repository-checkpoint.json` and `repository-preservation.json`:
- Branch `release/zenfolio-c2`, HEAD `d884a58729435e906b24c9399b264dc665ff2c46`, **0 staged files**.
- Phase 10.9D manifest: `77/78` matched (sole diff is self-omitted `changed-path-manifest.json`); Phase 10.9E `end.json`: `3,312` checked, `drift: []`.
- Original Groww & Zerodha workbooks (`2/2`) and sanitized fixtures (`4/4`): exact SHA-256 matches.
- `220` recovered and `2,127` baseline paths preserved.
- Only `docs/audits/phase10.9f/` added. Zero source, test, config, dependency, or database modifications.

**STOPPED — awaiting explicit owner review and decisions (`Q1`–`Q5` in `remaining-unknowns.json`) before beginning Phase 10.9F Stage 2.**
