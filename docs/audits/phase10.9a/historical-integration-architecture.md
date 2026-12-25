# Historical Integration Architecture (`cdd1f44`, `2026-12-19`)

Reconstructed strictly from the extracted `cdd1f44` modules and `docs/superpowers/specs/2026-11-03-active-vs-historical-portfolio-design.md`.

## Pipeline Stages

1. **Upload / Entry (`ImportTradesDialog.tsx`, 664 lines):**
   - Statement-first routing: calls `XLSX.utils.sheet_to_json(..., { header: 1, raw: false, defval: "", blankrows: false })` → `parseStatementSheets`.
   - Falls back to `csvImport.parseRows` (sparse `sheet_to_json` **without** `defval: ""`) **only** when `result.lots.length === 0 && result.sheets.length === 0`.
2. **Statement Parsing (`statementImport.ts`, 878 lines):**
   - Multi-block header detection, Indian number grouping, Groww `Scrip Level` skipping when `Trade Level` covers all instruments (`7388ae7`), `nseIsinMap.json` resolution, optional `/api/search` fallback.
   - Missing buy dates omitted (absent `entryDate`); unknown cost set to `entryPrice: null`; closed status with unknown cost set to `"Sold"`; preserves `statementPnl`.
   - Did **not** include `"entry price"` or `"status"` column aliases.
3. **Template CSV (`csvImport.ts`, 196 lines) & Manual (`manual.ts`, 73 lines):**
   - `rawHeaders = Object.keys(data[0])` (same sparse-header bug as V2 pre-10.7).
   - `parseStatus` matched substrings and defaulted unknown values (including `VOID`, `Cancelled`, blank) to `"Active"`; mapped `"sold"`/`"closed"`/`"exit"` to `"Sold Profit"`.
   - `manual.ts` defaulted blank `entryDate` to `new Date().toLocaleDateString("en-IN", ...)`.
4. **Fingerprinting & Replacement (`brokerImport.ts`, 138 lines):**
   - `assignFingerprints` built content keys with order-dependent `#occurrence` suffixes (no import date).
   - `planBrokerImport` replaced **all** rows belonging to the imported broker source while leaving other sources intact.
5. **INDmoney Sync (`syncPlan.ts`, 500 lines + `fifo.ts`, 148 lines):**
   - Derived FIFO closed lots from execution ledger; preserved manual rows; set `entryDate` to `formatTradeDate(now)` when no BUY fill existed; labeled break-even sales `"Sold Profit"`; grouped `!isOpen` (including invalid statuses) into `previousClosed`.
6. **Snapshot Parsing (`parseSnapshot.ts`, 118 lines):**
   - Normalized `market` (`US`/`NSE`), `currency`, `source` (`SOURCES` without `"upstox"`), `entryPrice` via `asCost` (`<= 0` → `null`), trimmed blank `entryDate` via `asText`, spread `...row` leaving `status` unvalidated.
7. **Position Engine (`positions.ts`, 869 lines):**
   - Grouped lots by `source:market:ticker` without deduplication, without `parentLotId` partial-sale reduction, without ambiguity detection, and without status allowlisting (`stock.status !== "Active"` treated as closed).
   - Overstated `HEROMOTORS`, `JPL`, `TWIN`, and undated Zerodha `RELIANCE` compared with V2 (see `docs/audits/phase10.7a/legacy-v2-results.json`).
8. **Exports (`ExportPortfolio.tsx`, 117 lines):**
   - Raw-only export (11 CSV / 15 XLSX columns), no reconciled/raw split or quantity-conservation columns.
