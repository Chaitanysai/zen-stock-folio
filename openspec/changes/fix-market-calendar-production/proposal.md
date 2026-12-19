# Proposal: Market Calendar Production Repair

## Why

The Market Calendar feature shipped in production with three user-visible defects
that break both data loading and desktop/tablet usability:

1. **Upstream 429 / 503 failure on historical requests.** `functions/api/_lib/indexHistory.ts`
   queries Yahoo Finance's `/v8/finance/chart` endpoint with only an `Accept`
   header, whereas ZenFolio's established Yahoo client (`src/lib/market-data/yahoo.ts`)
   sends browser-like `User-Agent`, `Accept`, and `Accept-Language` headers to
   avoid Yahoo's HTTP 429 HTML rate-limit responses to bare non-browser requests.
   When Yahoo returns 429 HTML, `fetchJson` fails and `/api/index-history` returns
   HTTP `503`.
2. **Contract, auth, cache, and error-surface mismatches.**
   - `/api/index-history` called `requireIdentity` instead of
     `requireVerifiedIdentity` (used by all 14 other authenticated endpoints),
     diverging from the application's email-verification boundary.
   - Unsupported HTTP methods had no JSON `405` handler.
   - Live-month KV entries expired at the same TTL as freshness (`15m`), so a
     provider failure on a warm cache could never actually fall back to a stale
     entry; and a valid empty cached month could be misclassified as a `503`
     when paired with a failure flag.
   - The server returned `cached: boolean` while the client typed `cached: number`.
   - The frontend collapsed `401`, `403`, `429`, and `503` into a single
     `"Index history unavailable"` message, and the app-wide React Query default
     retried `401`, `403`, and `429` unnecessarily.
3. **Oversized calendar cells on desktop and tablet.** Because `.zf-mc-cell` uses
   `aspect-ratio: 1 / 1` inside an unconstrained `minmax(0, 1fr)` grid column,
   cells expanded to ~121px square at 1440px and ~102px square at 768px, making
   the calendar disproportionately tall and visually unbalanced.

## What Changes

**Backend (`functions/api/`)**

- Add the established browser-like `User-Agent`, `Accept`, and `Accept-Language`
  headers to `functions/api/_lib/indexHistory.ts` while preserving the existing
  `8000ms` timeout, non-leaky error handling, and shared `upstream.ts` behaviour.
- Switch `functions/api/index-history.ts` to `requireVerifiedIdentity` (`401`
  unauthenticated, `403` email verification required) and add a JSON `405`
  fallback handler (`Allow: GET, OPTIONS`) without altering `OPTIONS`/CORS.
- Separate live-month freshness (`15m`) from KV retention (`24h`) in
  `functions/api/_lib/kvHistoryCache.ts` so warm-cache stale fallback genuinely
  triggers on upstream failure, and handle valid empty cached months deliberately
  without returning `503`.
- Expand backend unit and endpoint tests covering 429 HTML, 5xx, timeout/network
  failure, malformed JSON, unusable historical values, 401/403/405, warm-cache
  stale fallback, and valid empty cached responses.

**Frontend error handling & query retry (`src/lib/market/`, `src/hooks/`, `src/components/market-calendar/`)**

- Align `cached` to `boolean` in `src/lib/market/indexHistoryApi.ts` and expose
  `Retry-After` seconds on `IndexHistoryError` for `429` responses.
- Add a dedicated `shouldRetryIndexHistory` policy in `src/hooks/useIndexHistory.ts`
  so `400`/`401`/`403`/`404`/`405`/`429` and cancelled requests are never retried,
  while transient `5xx`/network failures retry at most once. Preserve neighbour
  month fetching (`requiresNeighbour`) for accurate monthly and first-session
  returns.
- Distinguish `unauthenticated`, `email-unverified`, `rate-limited`, `error`
  (unavailable), `empty`, and `stale` states in `useIndexHistory.ts`,
  `CalendarStates.tsx`, and `MarketCalendarView.tsx` with accurate messaging and
  contextual retry controls.

**Responsive calendar sizing (`src/styles/dashboard.css`)**

- Cap desktop cell width at `--mc-cell-max: 60px` (`--mc-grid-max: 444px` across
  7 equal columns and 6 `4px` gaps) and align `.zf-mc-main` to
  `minmax(0, var(--mc-grid-max)) minmax(268px, 340px)` with a `20px` gap so the
  summary and detail panel sit cleanly beside the calendar without an artificial
  gap.
- Center the compact single-column layout at `<= 1024px`, apply the exact same
  grid width constraints to loading skeletons so the page does not jump on load,
  and preserve the `42px` mobile cell sizing (`<= 640px`), mobile bottom sheet,
  light/dark themes, accessibility, and market-state colours.

## Capabilities

### New Capabilities

None. This change repairs and hardens the Market Calendar capabilities introduced
by `add-market-calendar-heatmap` without modifying or archiving that change.

### Modified Capabilities

- `market/index-history-api`: hardened upstream request headers, verified
  identity auth (`401`/`403`), JSON `405`, boolean `cached` contract, warm-cache
  stale fallback, and deliberate valid-empty cache handling.
- `market/calendar-heatmap-ui`: distinct user-facing error/auth/rate-limit/empty/stale
  states, query-specific retry policy, and bounded responsive cell sizing across
  desktop, tablet, and mobile viewports.

## Impact

- Backend: `functions/api/_lib/indexHistory.ts`, `functions/api/_lib/kvHistoryCache.ts`,
  `functions/api/index-history.ts`, and their unit/endpoint test suites.
- Frontend: `src/lib/market/indexHistoryApi.ts`, `src/hooks/useIndexHistory.ts`,
  `src/components/market-calendar/CalendarStates.tsx`,
  `src/components/market-calendar/MarketCalendarView.tsx`,
  `src/styles/dashboard.css`, and their unit/component/layout test suites.
- No unrelated API endpoints, Cloudflare/Firebase production configs, or other
  worktrees are modified.
