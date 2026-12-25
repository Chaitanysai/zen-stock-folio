# Phase 10.7 transaction ingestion and legacy integration recovery

## Why

Phase 10.6 independent acceptance failed on three P1 defects (`F106-01`, `F106-02`, `F106-03`). Phase 10.7A traced all three to upstream ingestion code inherited from `21a9251` (`cdd1f44` baseline), amplified by V2's stronger reconciliation engine and reversed import routing:

- `F106-01`: `ImportTradesDialog` uses sparse `sheet_to_json` without `defval: ""`, and `csvImport.parseRows` reads headers only from `Object.keys(data[0])`, dropping later sale columns on opening-first CSVs.
- `F106-02`: `csvImport` delegates blank `entryDate` to `manual.ts`, which fabricates today's local date; `positions.ts` then accepts matching fabricated dates without chronology validation (`exitDate >= entryDate`).
- `F106-03`: `csvImport.parseStatus` defaults unknown statuses (e.g. `VOID`) to `"Active"`, while `parseSnapshot` passes unsupported values verbatim and downstream reconciliation/UI treat every `status !== "Active"` as a closed sale.

## What Changes

- Retain V2's `positions.ts`, `valuation.ts`, `ExportPortfolio.tsx`, `brokers/merge.ts`, and `functions/api/brokers/*` architecture (no rollback to `cdd1f44`).
- Add one shared pure contract (`src/lib/portfolio/transactionContract.ts`) for strict status classification (independent direction and lifecycle), canonical ISO date parsing, and chronology checks.
- Reimplement `src/lib/portfolio/csvImport.ts` and `src/components/ImportTradesDialog.tsx` with `header: 1, defval: ""` matrix parsing, complete header discovery independent of row order, row-specific error reporting, blocked-ticker isolation, and explicit confirmation before importing unrelated valid tickers.
- Adapt `src/lib/portfolio/manual.ts`, `src/lib/statementImport.ts`, `src/lib/data/parseSnapshot.ts`, `src/lib/portfolio/syncPlan.ts`, `src/data/sampleData.ts`, and `src/components/transactionForm.ts` / `AddTransactionDialog.tsx` / `EditTransactionDialog.tsx` to preserve unknown dates, separate import timestamps from transaction dates, restore `"Sold"` / `statementPnl`, and prevent invalid statuses from entering financial totals.
- Apply minimal surgical guards in `src/lib/portfolio/positions.ts` and downstream display/analytics/export consumers to share `transactionContract.ts` and quarantine invalid statuses and inverted chronology.

## Capabilities

### New Capabilities

- `transaction-ingestion` specifies order-independent CSV parsing, unknown-date preservation, chronology checks, and authoritative status validation across ingestion, persistence, reconciliation, display, and export.

## Impact

Local unstaged changes only; no dependency upgrades, authentication changes, rules/API changes, Phase 9.2 visual redesign, historical OpenSpec changes, commits, pushes, merges, or deployments.
