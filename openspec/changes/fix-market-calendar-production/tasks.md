# Tasks & Acceptance Criteria: Market Calendar Production Repair

## 1. Backend Upstream & Endpoint Repair

- [x] 1.1 Add browser-like `User-Agent`, `Accept`, and `Accept-Language` headers
      to `functions/api/_lib/indexHistory.ts` matching `src/lib/market-data/yahoo.ts`,
      preserving the `8000ms` timeout and non-leaky error handling.
- [x] 1.2 Add unit tests in `functions/api/_lib/indexHistory.test.ts` covering
      429 HTML responses, 5xx responses, timeout/network failures, malformed JSON,
      and unusable historical values (NaN/null/non-positive closes).
- [x] 1.3 Switch `functions/api/index-history.ts` from `requireIdentity` to
      `requireVerifiedIdentity` (`401` unauthenticated, `403` email verification
      required).
- [x] 1.4 Add `onRequest` JSON `405` handler (`Allow: GET, OPTIONS`) without
      breaking `OPTIONS` CORS preflight.
- [x] 1.5 Separate live-month freshness (`15m`) from KV retention (`24h`) in
      `functions/api/_lib/kvHistoryCache.ts` and fix warm-cache stale fallback
      and valid empty cached response handling in `functions/api/index-history.ts`.
- [x] 1.6 Update `functions/api/_lib/kvHistoryCache.test.ts`,
      `functions/api/index-history.test.ts`, and
      `functions/api/index-history.range.test.ts` to cover warm-cache stale
      fallback, valid empty cached responses, 401/403/405, and `cached: boolean`.

## 2. Frontend Contract, Retry Policy & Error States

- [x] 2.1 Align `cached` to `boolean` and parse `Retry-After` on `429` in
      `src/lib/market/indexHistoryApi.ts`; add unit tests in
      `src/lib/market/indexHistoryApi.test.ts`.
- [x] 2.2 Implement `shouldRetryIndexHistory` (no retry on `400`/`401`/`403`/`404`/`405`/`429`
      or cancelled; max 1 retry on transient `5xx`/network) and expanded
      `IndexHistoryStatus` in `src/hooks/useIndexHistory.ts` while preserving
      previous-month neighbour fetching (`requiresNeighbour`).
- [x] 2.3 Update `src/components/market-calendar/CalendarStates.tsx` and
      `src/components/market-calendar/MarketCalendarView.tsx` to render distinct,
      accurate notices for `unauthenticated`, `email-unverified`, `rate-limited`,
      `error` (unavailable), `empty`, and `stale` states, with retry only where
      appropriate.
- [x] 2.4 Add regression tests in `src/hooks/useIndexHistory.test.tsx`,
      `src/components/market-calendar/CalendarStates.test.tsx`, and
      `src/components/market-calendar/MarketCalendarView.test.tsx` for every
      state and retry rule.

## 3. Responsive Calendar Sizing & Skeleton Alignment

- [x] 3.1 Update `src/styles/dashboard.css` to cap desktop cells at `60px`
      (`444px` grid max-width), align `.zf-mc-main` columns without an artificial
      gap, center the compact tablet single column at `<= 1024px`, match loading
      skeleton dimensions, and preserve `42px` mobile sizing (`<= 640px`),
      mobile detail sheet, light/dark themes, and market-state colours.
- [x] 3.2 Update `src/components/market-calendar/responsiveLayout.test.ts` to
      assert the updated sizing and breakpoint cascade rules.

## 4. Specification & Verification

- [x] 4.1 Author OpenSpec change `openspec/changes/fix-market-calendar-production/`
      (proposal, design, specs, tasks) without modifying or archiving
      `add-market-calendar-heatmap`.
- [x] 4.2 Run the full validation sequence in order: Functions tests, frontend
      tests, TypeScript checks, scoped ESLint, production Vite build, Wrangler
      Functions build, and `openspec validate fix-market-calendar-production --strict`.
- [x] 4.3 Verify actual computed cell and grid dimensions via Playwright at
      1440px, 768px, 390px, and 360px in both dark and light themes, across all
      four indices (`NIFTY 50`, `BSE SENSEX`, `S&P 500`, `NASDAQ Composite`) and
      all calendar states.

## Acceptance Criteria

1. Desktop (`1440px`) calendar cells measure `<= 60px` square, grid max-width is
   `~444px`, and the summary/detail column aligns beside it with no large gap.
2. Tablet (`768px`) renders a compact, centered single-column calendar (`<= 444px`
   grid, `<= 60px` cells) with no horizontal overflow.
3. Mobile (`390px`, `360px`) fits available width with no horizontal overflow,
   preserving touch usability and the mobile detail sheet.
4. Loading skeletons match the loaded calendar grid dimensions so the page does
   not jump when data resolves.
5. `401`, `403`, `429`, `503`/network failure, empty, and stale states each
   display distinct, accurate user messaging, never showing `"Index history
   unavailable"` for authentication or verification failures, and never
   auto-retrying `401`, `403`, or `429`.
6. All backend tests, frontend tests, TypeScript checks, scoped ESLint, Vite
   production build, Wrangler Functions build, and strict OpenSpec validation
   pass.
