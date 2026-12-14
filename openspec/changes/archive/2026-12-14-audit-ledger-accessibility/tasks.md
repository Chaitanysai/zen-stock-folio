## 1. Comprehensive Audit
- [x] 1.1 Audit all 16 application routes, dialogs, forms, charts, tables, AssistZF, search, and mobile navigation across desktop, 320px/390px, light/dark themes, keyboard traversal, and contrast.
- [x] 1.2 Document findings, severity, affected components, and create and strictly validate the Phase 9 OpenSpec change.

## 2. Accessibility Refinements
- [x] 2.1 Fix dark-mode `--on-brand` / `--brand-strong` contrast (`src/index.css`, `src/lib/theme/accent.ts`, `landing.css`) and add `@media (forced-colors: active)` support.
- [x] 2.2 Fix `DateField` nested interactive control (`date-field.tsx`), minimum desktop/mobile target sizes (`checkbox.tsx`, `dashboard.css`, `HealthPanel.tsx`), and shortcut hints (`Shell.tsx`).
- [x] 2.3 Fix semantic heading levels (`PortfolioCharts.tsx`), empty table headers (`PositionTable.tsx`, `PortfolioTable.tsx`, `TradeStrategyTable.tsx`, `WatchlistTable.tsx`), duplicate nav group announcements (`Shell.tsx`), decorative icon `aria-hidden` gaps, and dialog descriptions/title IDs (`AddTransactionDialog.tsx`, `EditTransactionDialog.tsx`, `PriceAlerts.tsx`, `RiskAnalysis.tsx`, `BrokerFormDialog.tsx`, `command.tsx`, `TradeJournal.tsx`, `TradeStrategyTable.tsx`, `WatchlistTable.tsx`).
- [x] 2.4 Add accessible chart summaries/fallback tables (`PortfolioCharts.tsx`, `CloseBarCard.tsx`, `MarketCandlestick.tsx`) and explicit non-color gain/loss semantics (`TradeHistory.tsx`, `TradeAnalytics.tsx`, `RiskAnalysis.tsx`, `AssistantCards.tsx`, `CloseBarCard.tsx`, `FnOTable.tsx`, `PositionTable.tsx`).
- [x] 2.5 Implement accessible field validation (`aria-invalid`, `aria-describedby`, focus first invalid field) and live announcements across `Login.tsx`, `AddTransactionDialog.tsx`, `EditTransactionDialog.tsx`, `PriceAlerts.tsx`, `BrokerFormDialog.tsx`, `ImportTradesDialog.tsx`, `SymbolSearch.tsx`, and `Index.tsx`.

## 3. Verification and Reporting
- [x] 3.1 Add focused component accessibility tests (keyboard, ARIA, validation focus, non-color polarity, target semantics) and run targeted + full Vitest suite, TypeScript, and changed-file ESLint.
- [x] 3.2 Run Playwright matrix covering contrast, keyboard traversal, dialog focus trap/restoration, 200% zoom, 320px/768px/1440px reflow, reduced motion, forced-colors, light/dark themes, and generate the Phase 9 accessibility audit report + localized before/after comparison gallery for accessibility visual changes.
- [x] 3.3 Run strict OpenSpec validation, verify clean unstaged worktree state preserving Phases 1–8, archive when verified, and deliver final completion report.

## Verification notes
Audit report is `docs/audit/2026-12-14-phase9-accessibility-audit.md` and comparison gallery is `ledger-qa.local/phase9-review.html`. Full Vitest passed (`106` files / `995` tests passed, `3` files / `21` tests skipped for Firebase emulator tests), TypeScript app + functions passed (`0` errors), changed-file ESLint introduced `0` new diagnostics, Playwright verification passed across `32` route/theme pairs (`issues=0`, `keyboardChecks=passed`), and `npm run build` stops as expected at the preserved Firebase configuration guard (`assertFirebaseConfig`). No physical VoiceOver/NVDA/JAWS screen-reader certification is claimed.
