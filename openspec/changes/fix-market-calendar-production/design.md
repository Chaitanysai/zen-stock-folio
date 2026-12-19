# Design: Market Calendar Production Repair

## Context

The Market Calendar feature (`add-market-calendar-heatmap`) is already deployed
to production. Production diagnostics and headless Playwright measurements
confirmed three concrete failure modes:

1. Yahoo Finance rejects non-browser chart requests lacking browser-like headers
   with HTTP `429` HTML, causing `/api/index-history` to return `503`.
2. Endpoint auth/method/cache edge cases (`requireIdentity` vs
   `requireVerifiedIdentity`, missing JSON `405`, live-month KV eviction before
   stale fallback can fire, `cached` type mismatch) combined with a single
   catch-all frontend error state (`"Index history unavailable"`) and React
   Query's default 3-retry loop on `401`/`403`/`429`.
3. Unbounded `1fr` desktop/tablet calendar columns combined with
   `aspect-ratio: 1 / 1` stretched cells to ~121px (1440px viewport) and ~102px
   (768px viewport).

## Goals / Non-Goals

**Goals**

- Send the established browser-like Yahoo request headers (`User-Agent`,
  `Accept`, `Accept-Language`) from `indexHistory.ts` while preserving the
  `8000ms` timeout and non-leaky error handling.
- Align `/api/index-history` with all other authenticated endpoints via
  `requireVerifiedIdentity`, add JSON `405` (`Allow: GET, OPTIONS`), keep
  `cached: boolean`, make warm-cache stale fallback genuinely reachable, and
  treat valid empty cached months consistently.
- Distinguish `unauthenticated`, `email-unverified`, `rate-limited`, `error`,
  `empty`, and `stale` states in the UI with accurate copy and contextual retry,
  preventing retries on `401`/`403`/`429` while preserving neighbour-month
  baseline fetching.
- Cap calendar cell size at `60px` on desktop (`444px` grid max-width), center
  the compact single column on tablet (`<= 1024px`), retain `42px` mobile intent
  (`<= 640px`), and match skeleton dimensions to eliminate layout shift.

**Non-Goals**

- Adding new upstream data providers, secrets, or unbounded retry loops.
- Modifying `functions/api/_lib/upstream.ts` or any unrelated API endpoints.
- Removing previous-month neighbour fetching (`requiresNeighbour`).
- Changing the `1024px` / `640px` breakpoints, mobile bottom sheet, market-state
  colours, or light/dark theme tokens.
- Modifying or archiving `openspec/changes/add-market-calendar-heatmap`.

## Decisions

### 1. Browser-like headers in `indexHistory.ts`

Reuse the exact header tuple already documented in `src/lib/market-data/yahoo.ts`:
- `User-Agent`: Chrome 131 Windows desktop UA
- `Accept`: `application/json,text/plain,*/*`
- `Accept-Language`: `en-US,en;q=0.9`

`fetchJson` in `upstream.ts` already parses non-JSON/HTML responses safely and
throws `UpstreamError` without surfacing raw HTML; `indexHistory.ts` maps all
upstream failures to clean, safe error messages.

### 2. Auth parity (`requireVerifiedIdentity`) and JSON `405`

All 14 other authenticated endpoints in `functions/api/` use
`requireVerifiedIdentity`, which returns `401` for missing/invalid tokens and
`403` for unverified emails. Switching `index-history.ts` to
`requireVerifiedIdentity` eliminates the inconsistency. Adding `onRequest` as a
method fallback returns a JSON `405` with `Allow: GET, OPTIONS` for unsupported
methods (`POST`, `PUT`, `DELETE`, `PATCH`) while `onRequestGet` and
`onRequestOptions` continue to handle `GET` and CORS preflight.

### 3. Live-month freshness vs. KV retention for stale fallback

Previously, live-month KV entries were stored with `expirationTtl: 900` (15m),
identical to their freshness window, so once a live entry became stale, KV had
already evicted it and stale fallback could never execute. We separate:
- **Freshness window** (`isCacheEntryFresh`): settled months are always fresh;
  live months are fresh for `LIVE_MONTH_TTL_SECONDS = 900` (15m) from
  `fetchedAt`.
- **KV retention TTL** (`kvRetentionTtlForMonth`): settled months retain for
  `365d`; live months retain for `LIVE_MONTH_STALE_TTL_SECONDS = 86400` (24h).

When a live-month entry is between 15m and 24h old, the endpoint attempts an
upstream refresh. If upstream fails, the retained entry is returned with
`cached: true, stale: true`. An `unrecoveredFailure` flag ensures that valid
empty cached months (0 sessions) return `200` (`cached: true`, `stale` per
freshness) rather than `503`, while an uncached upstream failure returns `503`.

### 4. Client contract, retry policy, and six-state UI model

- `indexHistoryApi.ts` types `cached: boolean` (coercing legacy numeric values
  if encountered), extracts `Retry-After` seconds on `429`, and sets
  `cancelled: true` on `AbortError`.
- `useIndexHistory.ts` defines `shouldRetryIndexHistory(failureCount, error)`:
  returns `false` for `cancelled` errors and HTTP `400`, `401`, `403`, `404`,
  `405`, `429`; allows at most `1` retry for transient `5xx` or network errors.
  This overrides React Query's app-wide default retry count (3) specifically for
  index-history queries without affecting unrelated queries.
- `IndexHistoryStatus` distinguishes `loading`, `ready`, `empty`, `stale`,
  `unauthenticated`, `email-unverified`, `rate-limited`, and `error`.
- `CalendarStates.tsx` renders distinct titles, accurate copy, and contextual
  retry controls (retry button only on `error`, `rate-limited`, and `stale`;
  omitted on `unauthenticated`, `email-unverified`, and `empty`).

### 5. Bounded responsive calendar sizing

- `.zf-mc` defines `--mc-cell-max: 60px` and
  `--mc-grid-max: calc(7 * var(--mc-cell-max) + 6 * var(--mc-gap))` (`444px` at
  `--mc-gap: 4px`).
- Desktop (`> 1024px`): `.zf-mc-main` uses
  `grid-template-columns: minmax(0, var(--mc-grid-max)) minmax(268px, 340px)`
  with `gap: 20px`, keeping the summary and detail panel immediately beside the
  `444px` grid with no artificial whitespace gap.
- Tablet (`<= 1024px`): `.zf-mc-main` collapses to a centered single column
  `minmax(0, var(--mc-grid-max))` with `justify-content: center`; loading
  skeletons inside `.zf-mc-body-state .zf-mc-grid-wrap` apply `max-width:
  var(--mc-grid-max)` and `margin-inline: auto` so dimensions match loaded state
  1-to-1.
- Mobile (`<= 640px`): `.zf-mc-main` restores `minmax(0, 1fr)`,
  `.zf-mc-grid-wrap` uses `max-width: 100%`, and `--mc-cell: 42px` /
  `--mc-gap: 3px` retain compact full-width touch ergonomics.

## Risks / Trade-offs

- **Yahoo upstream variability**: Yahoo Finance may still throttle datacenter
  IPs intermittently even with browser headers. Warm-cache stale fallback (24h
  retention for live months, 365d for settled months) mitigates transient
  outages without introducing unbounded retries.
- **Test timing with 1 transient retry**: Because `useIndexHistory` explicitly
  sets `retry: shouldRetryIndexHistory`, unit tests that simulate `5xx` errors
  should configure `retryDelay: 0` on their test `QueryClient` so the single
  transient retry completes immediately without artificial timer delays.
