# Proposal: Market Calendar Heat Map

## Why

ZenFolio tracks a user's own portfolio but gives no view of how the *benchmark
markets* moved. Traders routinely ask "was NIFTY up or down on the day I bought?"
and today must leave the app to answer it.

A monthly calendar that colours each trading session green/red by its official
daily close makes that question answerable in-app, and it reuses ZenFolio's own
already-trusted market infrastructure rather than a second source of truth.

**Blocking discovery:** the existing backend cannot serve this. The provider
layer (`functions/api/_lib/upstream.ts` consumers) only ever reads the single
latest quote from Yahoo's `chart` endpoint `meta` block — never the
`timestamp` / `indicators.quote[].close` arrays that contain daily history.
Upstox is used for live quotes only, and the KV cache
(`functions/api/_lib/kvPriceCache.ts`) stores one settled quote per ticker, not
a series. So there is **no way today to obtain a previous-trading-session close
for an arbitrary past date, for any index.** Closing that gap is the core of
this change.

## What Changes

**Backend (Cloudflare Pages Functions)**

- Add `GET /api/index-history` — daily close series for one supported index
  over a bounded date range. Reuses the **existing, already-integrated Yahoo
  chart provider**, now parsing the `timestamp` + `close` arrays it already
  returns but that current code discards. No new provider, no new secret.
- Add an index registry (server-side) mapping the four supported symbols to
  their Yahoo symbol, currency, exchange calendar and number locale.
- Add a KV-backed history cache keyed per `(index, month)`, with a TTL policy
  that matches the existing EOD-cache philosophy: long TTL for fully-settled
  past months, short TTL for the month containing today.
- Endpoint requires a Firebase ID token, exactly like `/api/prices`, and gets a
  rate-limit budget. No unauthenticated route is introduced.

**Exchange calendars**

- Add an exchange-aware adapter (`src/lib/market/tradingCalendar.ts`) that
  **reuses production's existing calendars** rather than duplicating them:
  `nseHolidays.ts` (NSE), `usHolidays.ts` (NYSE/NASDAQ) and `exchangeTime.ts`
  (per-exchange `Intl` wall-clock arithmetic). The existing modules are not
  edited and keep their current contracts; the verified 2026 NSE list and the
  verified 2026–2027 US lists are surfaced as-is.
- BSE shares the NSE list but is reported with coverage `provisional` because
  there is no independently verified BSE circular in the codebase.
- Keep the existing hard rule: exchange status derives from the clock +
  calendar only, never from a successful API response.

**Frontend**

- New `market-calendar` module: pure calculation layer (daily change, previous
  *trading* session resolution, monthly compounded return) separated from
  rendering, so the maths is unit-testable without a DOM.
- New **Market Calendar** section (`calendar` id, `/dashboard/market-calendar`
  URL) in the dashboard's Insight (analytical) sidebar group, beside the
  existing Analytics (Trade Analytics) entry, which is preserved unchanged.
- Monthly calendar grid (Mon–Sun), index selector, prev/next/current-month
  navigation, month summary statistics, and a day-detail panel that becomes a
  bottom sheet on mobile (existing `vaul` drawer pattern).
- Colour intensity proportional to magnitude, scaled within the displayed
  month so one extreme day cannot flatten the rest.
- The history request goes through production's `apiFetch` (`@/lib/api`), so
  the active Firebase ID token is attached by the existing auth-token module.

## Capabilities

### New Capabilities

- `market/index-history-api`: server-side daily index close series — supported
  index registry, provider adapter, response contract, auth boundary, caching
  and failure/stale handling for `GET /api/index-history`.
- `market/calendar-calculations`: the pure, deterministic return maths —
  daily percentage and point change, previous *trading* session resolution,
  neutral/zero handling, and the compounded monthly return.
- `market/calendar-heatmap-ui`: the calendar experience — grid layout and date
  alignment, trading/weekend/holiday/unavailable cell states, intensity scale
  and legend, index selection, month navigation, month summary, day detail
  interaction and responsive behaviour.
- `market/exchange-calendars`: the contract for trading-day determination
  across the supported exchanges, including coverage/degradation signalling and
  the rule that missing price data must never be rendered as a holiday.

### Modified Capabilities

None. `openspec list --specs` reports no existing specs (OpenSpec was
initialised for this change), and the existing `marketStatus` / `nseHolidays` /
`usHolidays` / `exchangeStatus` modules are reused as-is through an adapter —
their current contract and verified holiday data are preserved, not changed.

## Impact

**New files — backend**

- `functions/api/index-history.ts` (+ `index-history.test.ts`, `index-history.range.test.ts`)
- `functions/api/_lib/indexRegistry.ts` (+ test)
- `functions/api/_lib/indexHistory.ts` (+ test) — Yahoo chart adapter and payload parser
- `functions/api/_lib/kvHistoryCache.ts` (+ test)
- `functions/api/_lib/historySchema.ts` (+ test) — Zod query schema, date validation

**New files — shared / frontend**

- `src/lib/market/tradingCalendar.ts` (+ test) — adapter over the production calendars
- `src/lib/market/indexRegistry.ts` (+ test)
- `src/lib/market/indexHistoryApi.ts` — client transport via `apiFetch`
- `src/lib/market/calendarReturns.ts`, `calendarFormat.ts`, `monthGrid.ts`, `monthMath.ts`, `heatScale.ts` (+ tests)
- `src/hooks/useIndexHistory.ts` (+ test)
- `src/components/market-calendar/*` — the view, grid, cell, legend, selector, nav, summary, detail and bottom sheet (+ tests)

**Modified**

- `functions/api/_lib/types.ts` — `IndexHistoryQuery/Session/Response` types
- `functions/api/_lib/ratelimit.ts` — `RATE_LIMITS.indexHistory`
- `functions/api/_lib/testHelpers.ts` — `kvBinding` also models a single-key `get`
- `src/lib/navigation/routes.ts` — `calendar` section id, slug `market-calendar`, label
- `src/components/dashboard/nav.ts` — `calendar` tab in the Insight group + page title
- `src/pages/Index.tsx` — lazy `MarketCalendarView` import and `calendar` render branch
- `src/lib/assistant/sectionGuidance.ts`, `src/lib/assistant/toolCatalog.ts`,
  `functions/api/assistant/_lib/degraded.ts` — exhaustive section maps gain `calendar`
- `src/styles/dashboard.css` — the `.zf-mc` calendar block appended (with production
  token equivalents: `--ease-route`, `--focus-ring`, `hsl(var(--brand))`)
- `src/test/setup.ts` — `AbortSignal.any` shim for the transport's timeout combine
- `docs/market-calendar.md`, `docs/market-calendar-verification.md`

**Preserved (not edited):** `src/lib/market/nseHolidays.ts`, `usHolidays.ts`,
`exchangeStatus.ts`, `exchangeTime.ts`, `sessions.ts`, `marketStatus.ts`, and the
Trade Analytics component and route.

**External dependencies:** none added. Reuses `zod`, existing `_lib/*` helpers,
the mounted React Query provider, `vaul`, `lucide-react` — all already in `package.json`.

**Out of scope (explicitly deferred):** 3/6/12-month period selection, Android
home-screen widget, and any change to the Vercel `api/` rollback path.

**Risk:** historical index data for the four symbols must be verified against a
real source before the calendar is considered correct. If Yahoo cannot supply a
symbol's history with acceptable reliability, that symbol ships disabled with an
honest "unavailable" state rather than fabricated data.
