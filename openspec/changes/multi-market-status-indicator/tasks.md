# Tasks — Multi-Market Status Indicator

## 1. Baseline & Data
- [x] 1.1 Add `ledger-qa.local/market-qa.mjs` and capture `market-before/` screenshots from the unmodified NSE-only toolbar (all viewports/themes/palettes and clock scenarios).
- [x] 1.2 Add `src/lib/market/usHolidays.ts` (2026–2027 holidays, early closes, coverage helpers) from NYSE/Nasdaq official schedules.
- [x] 1.3 Update `src/lib/market/nseHolidays.ts` with the verified 2026 NSE holiday list and the 2026-11-08 Muhurat timing-pending note; keep 2025 data and special session.

## 2. Multi-Market Engine
- [x] 2.1 Add `src/lib/market/exchangeStatus.ts`: zoned parts, DST-aware wall-clock→epoch, `getExchangeStatus`/`getAllExchangeStatuses`, phases (pre-market/open/after-hours/closed/weekend/holiday/unknown), next open/close, IST projections, labels.
- [x] 2.2 Point `src/lib/market/sessions.ts` at `usHolidays.ts` for holidays and early closes while preserving exported names/shapes.
- [x] 2.3 Extend `src/hooks/useMarketStatus.ts` with `useExchangeStatuses()` (plus `getExchangeStatusesSnapshot`/`subscribeExchangeStatuses`) on the same single module-level timer and minimum-boundary scheduling; keep `useMarketStatus()` unchanged for existing consumers.

## 3. Toolbar UI
- [x] 3.1 Add `src/components/dashboard/MarketStatusIndicator.tsx` (trigger + Radix popover, countdown interval only while open).
- [x] 3.2 Wire it into `TopBar` in `src/components/dashboard/Shell.tsx` and update `src/pages/Index.tsx` props.
- [x] 3.3 Add scoped `.zf-mkt-*` styles in `src/styles/dashboard.css` for desktop two-segment trigger, tablet compaction, ≤480px compact combined trigger, and the popover; token-only colors.

## 4. Tests
- [x] 4.1 Add `src/lib/market/exchangeStatus.test.ts` (boundaries, holidays, early closes, weekends, unknown year, DST EDT/EST, next open, IST conversions, NSE parity).
- [x] 4.2 Extend `src/lib/market/marketStatus.test.ts` for verified 2026 coverage/new holidays; extend `src/hooks/useMarketStatus.test.tsx` for shared timer and U.S. transitions.
- [x] 4.3 Add `src/components/dashboard/MarketStatusIndicator.test.tsx`; update `src/pages/Index.test.tsx` mock if needed.
- [x] 4.4 Run targeted vitest, then full `npx vitest run`, `npm run test:functions`, `npx tsc --noEmit`, `npm run typecheck:functions`, `npm run build` (logs redirected to `ledger-qa.local/`).

## 5. Visual QA & Report
- [x] 5.1 Run `market-qa.mjs --after` for all viewports/themes/palettes/scenarios with popover captures; verify zero overflow, ≥44px mobile controls, readable contrast, preserved toolbar controls.
- [x] 5.2 Capture/collect before/after screenshots and metrics, and present the final report (data sources, DST, files, screenshots, tests, limitations). Do not commit, push, merge or deploy.
