## 1. Shared contract
- [x] 1.1 Record Phase 10.7 starting checkpoint manifest (`docs/audits/phase10.7/starting-state.json`)
- [x] 1.2 Create `src/lib/portfolio/transactionContract.ts` for status allowlist, orthogonal direction/lifecycle, canonical ISO date parsing, and chronology checks

## 2. Upstream ingestion & normalization
- [x] 2.1 Reimplement `src/lib/portfolio/csvImport.ts` with `parseMatrix`, union-header `parseRows`, strict status validation, blank-date preservation, chronology checks, and blocked-ticker partial-import isolation
- [x] 2.2 Reimplement `src/components/ImportTradesDialog.tsx` with `header: 1, defval: ""` parsing, template/statement routing, row-specific error display, and explicit partial-import confirmation
- [x] 2.3 Adapt `src/lib/portfolio/manual.ts`, `src/components/transactionForm.ts`, `src/components/AddTransactionDialog.tsx`, and `src/components/EditTransactionDialog.tsx`
- [x] 2.4 Adapt `src/lib/statementImport.ts`, `src/lib/data/parseSnapshot.ts`, `src/lib/portfolio/syncPlan.ts`, and `src/data/sampleData.ts`

## 3. Shared contract adoption across V2 reconciliation & surfaces
- [x] 3.1 Add minimal surgical status/chronology guards and deterministic tie-breaks to `src/lib/portfolio/positions.ts`
- [x] 3.2 Align `valuation.ts`, `pnlCharts.ts`, `summaryTiles.ts`, `calculations.ts`, `ExportPortfolio.tsx`, `PortfolioTable.tsx`, `positionHistory.ts`, `PositionHistoryTable.tsx`, `TradeHistory.tsx`, `PortfolioCharts.tsx`, `AIInsights.tsx`, `TradeAnalytics.tsx`, and `Index.tsx` to `transactionContract.ts`

## 4. Verification & evidence
- [x] 4.1 Add comprehensive regression, property, order-independence, date, status, and broker compatibility tests
- [x] 4.2 Run TypeScript (app/functions), ESLint, Vitest, emulators, Vite config, production build, npm audit, OpenSpec strict validate, and browser checks with CSV/XLSX read-back
- [x] 4.3 Produce `docs/audits/phase10.7/` report, all required JSON evidence files, and repository preservation proof
