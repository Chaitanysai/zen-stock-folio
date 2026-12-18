# Market Calendar

A per-month heat map of how a benchmark index moved, one cell per calendar date,
under **Analytics → Market Calendar** in the dashboard.

This document is the reference both index registries point at
(`src/lib/market/indexRegistry.ts`, `functions/api/_lib/indexRegistry.ts`). It
states the data source, the mappings, the return calculations, the exchange
calendars, the caching contract and the known limitations. Every figure and
identifier below was read from the implementation, not restated from intent.

---

## 1. Architecture

The feature spans four layers. Each is independently testable, and the
correctness rules live in the layer where they can be enforced structurally
rather than by convention.

```
┌─ UI ─────────────────────────────────────────────────────────────────────┐
│ src/pages/Index.tsx           calendar section render, lazy chunk        │
│ src/components/dashboard/nav.ts  Insight-group entry (beside Analytics) │
│ src/lib/navigation/routes.ts  `calendar` id -> /dashboard/market-calendar│
│ src/components/market-calendar/                                          │
│   MarketCalendarView.tsx      status ladder, controls, layout            │
│   MonthGrid.tsx               Monday-first grid, roving day cells        │
│   CalendarCell / CalendarBlank / CalendarMissing                         │
│   MonthSummaryPanel.tsx       counts, best, worst, both monthly figures  │
│   SessionDetail.tsx           desktop detail panel                       │
│   MobileDetailSheet.tsx       bottom sheet, mounted only at phone widths │
│   IndexSelector.tsx, Legend.tsx, CalendarNotice/Loading                  │
└──────────────────────────────────────────────────────────────────────────┘
┌─ Client data ────────────────────────────────────────────────────────────┐
│ src/hooks/useIndexHistory.ts    @tanstack/react-query, key (index, month)│
│ src/lib/market/indexHistoryApi.ts  fetch, timeout, payload validation    │
└──────────────────────────────────────────────────────────────────────────┘
┌─ Pure domain ────────────────────────────────────────────────────────────┐
│ src/lib/market/tradingCalendar.ts   exchange calendars, coverage         │
│ src/lib/market/calendarReturns.ts   classification, monthly summary      │
│ src/lib/market/monthGrid.ts, monthMath.ts, heatScale.ts, calendarFormat  │
│ src/lib/market/indexRegistry.ts     client display metadata              │
└──────────────────────────────────────────────────────────────────────────┘
┌─ Server ─────────────────────────────────────────────────────────────────┐
│ functions/api/index-history.ts      authenticated, rate-limited, cached  │
│ functions/api/_lib/indexHistory.ts  upstream fetch + validation          │
│ functions/api/_lib/kvHistoryCache.ts  per-(index, month) KV cache        │
│ functions/api/_lib/indexRegistry.ts   symbol / exchange mapping          │
│ functions/api/_lib/historySchema.ts   request and value validation       │
└──────────────────────────────────────────────────────────────────────────┘
```

The three pure domain modules are DOM-free and network-free. That is what lets
the correctness rules — "a change is measured against the previous session that
actually traded", "missing data is never a holiday" — be tested exhaustively at
millisecond cost, rather than being asserted through a rendered grid.

### Why the section is lazy

`MarketCalendarView` is imported with `lazy()` in `src/pages/Index.tsx`, alongside
the other non-overview sections (the dashboard splits every section except the
overview/holdings/charts trio). The calendar's month grid, heat scale and
interval helpers emit as their own chunk, fetched the first time the section is
opened; a reader who never opens Market Calendar pays nothing for it. Its data
layer uses the `@tanstack/react-query` provider already mounted in `App.tsx`.

---

## 2. Data source and index mappings

Prices come from **Yahoo Finance's chart API** — the same provider already used
for the dashboard's live prices. This feature does not introduce a second
market-data provider.

```
GET https://query1.finance.yahoo.com/v8/finance/chart/<symbol>?…
```

The symbol never reaches the browser. The client requests
`/api/index-history?index=<ID>&from=<YYYY-MM-DD>&to=<YYYY-MM-DD>`, and the
Cloudflare Pages Function resolves the id to a symbol server-side. An unknown id
is rejected before any upstream call.

| Index id | Upstream symbol | Display name | Currency | Exchange | Locale |
|---|---|---|---|---|---|
| `NIFTY50` | `^NSEI` | NIFTY 50 | `INR` | `NSE` | `en-IN` |
| `SENSEX` | `^BSESN` | BSE SENSEX | `INR` | `BSE` | `en-IN` |
| `SP500` | `^GSPC` | S&P 500 | `USD` | `NYSE` | `en-US` |
| `NASDAQ` | `^IXIC` | NASDAQ Composite | `USD` | `NASDAQ` | `en-US` |

This table matches `functions/api/_lib/indexRegistry.ts` (`INDEX_REGISTRY`) line
for line on `id`, `symbol`, `name`, `currency`, `exchange` and `locale`.

The **display order** of the four indices is the order of that array, and is
carried client-side by `src/lib/market/indexRegistry.ts` (`INDEX_DISPLAY`). The
default index on open is `NIFTY50` (`DEFAULT_INDEX_ID`).

The client holds its own copy of the display metadata because the selector must
render before any network call returns. The two registries are kept from drifting
by a test that asserts they agree on ids and currencies
(`src/lib/market/indexRegistry.test.ts`).

### Locale is not decoration

The locale drives the **date format** as well as digit grouping and currency
symbol. The same date renders `3 November 2026` under an Indian index and
`November 3, 2026` under a US index; ₹23,43,567.89 under one and $2,343,567.89
under the other. Switching index changes all of these together, and a test
asserts exactly that.

---

## 3. Return calculations

### 3.1 Daily change

For a trading date `d`, the change is measured from the **previous session that
actually traded**, never the previous calendar date:

```
percent(d) = ( close(d) / close(prevTradingSession(d)) − 1 ) × 100
points(d)  =   close(d) − close(prevTradingSession(d))
```

`prevTradingSession(d)` is resolved in two steps:

1. `previousTradingDay(exchange, d)` from the exchange calendar — which skips
   weekends, holidays and known special sessions.
2. If the calendar cannot supply one (a year whose coverage is `missing`, or a
   series whose predecessor falls outside the requested window), the fallback is
   the **most recent observed session strictly before `d`** in the fetched
   series.

If neither yields a usable baseline, the day is `unavailable`. It is never given
0%, never given a substituted price, and never a direction. Division by zero is
structurally impossible: a baseline is only accepted when it is a finite number
greater than 0.

### 3.2 Day states

`DayState` is one of `positive | negative | unchanged | weekend | holiday |
unavailable | pending`.

The load-bearing distinction is that **trading-day status and price availability
are independent facts**:

- `weekend` and `holiday` are properties of the *exchange calendar*.
- `unavailable` means *the calendar says this is a trading day, but no usable
  baseline close could be obtained*. It is a statement about the data, not about
  the exchange.
- `pending` means *this is the current date and its exchange is still genuinely
  trading*. An open session has no close yet, so it has not earned a direction.

Consequently: **missing historical data never means a holiday.** A trading date
with no obtainable close renders as `unavailable` (visually distinct, and
labelled as such), never as a closed market.

`unchanged` is reserved for a genuine ±0.00% move within a small epsilon
(`HEAT_NEUTRAL_EPSILON = 0.005`), and is *not* a bucket that unclassified
sessions fall into.

### 3.3 Monthly return vs. sum of daily changes

These are two different quantities and the UI shows both, labelled.

- **`monthlyChangePercent`** is the month's actual return:
  `(lastClose / baselineClose − 1) × 100`, where `baselineClose` is the close of
  the session **preceding the month's first available session** — i.e. the
  starting point *before* the month began. For a single index this equals the
  compounded product of the daily returns.
- **`sumOfDailyChanges`** is the arithmetic sum of the classified daily
  percentages. It is *not* the month's return, and is never presented as one. It
  is displayed separately so a reader can see why the two differ.

For November 2026 on NIFTY 50 these are **+13.44%** (compounded monthly return)
and **+12.77%** (sum of daily percentage changes). The gap is the compounding
that the sum omits. Confusing the two is the specific error this separation
exists to prevent.

### 3.4 Partial months

`computeMonthSummary` marks a month `partial` — and the UI says so — when either:

- the month is the exchange's **current** month, or
- any day in it is `unavailable` or `pending`.

A month's return additionally requires a baseline session, which for the first
trading day of a month lies in the *previous* month. The client therefore fetches
a neighbour month alongside the displayed one; without it, a month's first
session would be `unavailable` and the return unavailable with it.

### 3.5 Ranking

Best and worst sessions rank by percentage. Ties break on the **earlier date**, so
the reported best/worst is stable across renders and refetches rather than
flapping between equal-valued days.

### 3.6 Adjusted vs. unadjusted close

**The series is unadjusted close**, for all four indices. No index uses an
adjusted series, so no index-to-convention exception exists to document.

The reasoning: the calendar answers "how did the index move that day?", and an
index's published level is an unadjusted figure. Using an adjusted series here
would make the displayed close disagree with the level a reader sees quoted
anywhere else — on the exchange's own site, in the financial press, in the
index provider's daily release — which is a worse failure than the dividend
artifact it would remove. It also keeps the value directly comparable with the
live index level the dashboard shows elsewhere.

An index level is not itself dividend-adjusted in the way a single stock's price
series may be, so the choice is also the simpler one: there is one convention
across all four indices, and it matches the quoted level.

---

## 4. Exchange calendars

A trading date is classified by the exchange's own calendar, resolved in the
exchange's timezone (`Asia/Kolkata` for NSE/BSE, `America/New_York` for
NYSE/NASDAQ). A calendar date here is not an instant, and the exchange's timezone
— never the runtime's and never the caller's — governs whether a session has
settled.

### 4.1 Coverage levels

`CalendarCoverage` describes **the confidence of the exchange calendar for a
year**. It is not a statement about price availability.

| Level | Meaning |
|---|---|
| `verified` | The year's holiday list is hand-maintained from the official exchange source and is considered complete. |
| `provisional` | Only part of the year's holidays are known — typically fixed-date national holidays, with lunar-calendar and announced holidays not yet listed. |
| `missing` | No calendar is available for that year at all. |

A date on a `missing`-coverage year is **not** reported as a holiday. The
classifier reports a missing-coverage weekday as trading, carrying
`coverage: "missing"` so the caller can caveat it, and a weekend as a weekend
regardless of coverage. An unknown year must never be read as "the exchange was
shut".

### 4.2 Holiday sources

**NSE / BSE.** Hand-maintained annually from the exchange's published circular
(`src/lib/market/nseHolidays.ts`, the existing market-status calendar):

> https://www.nseindia.com/resources/exchange-communication-holidays

- **2025** is `verified`: the full published list (14 holidays + the Muhurat
  session on 2025-10-21).
- **2026** is `verified`: the full published list (20 entries, including
  Diwali-Balipratipada on 2026-11-10 and Guru Nanak Gurpurb on 2026-11-24).
- **2027** has no entry: coverage `missing`.

**BSE shares the NSE calendar** (same holiday list and Muhurat session) but
carries coverage `provisional`, because there is no independently verified BSE
circular in this codebase — so a BSE year never reads as `verified`.

The exchange-aware view lives in `src/lib/market/tradingCalendar.ts`, which
delegates to `nseHolidays.ts` (NSE/BSE) and `usHolidays.ts` (NYSE/NASDAQ) rather
than duplicating their data; `marketStatus.ts` and `exchangeStatus.ts` are
unchanged.

**NYSE / Nasdaq.** Hand-maintained in `src/lib/market/usHolidays.ts`:

- **2026** and **2027** are `verified`: the full NYSE/NASDAQ schedule, including
  the observed-day shifts (e.g. Independence Day observed 2026-07-03, Christmas
  observed 2027-12-24) and early-close half-days.
- Any other year has no entry and reports `missing` — never "no holidays".

**Early-close half-days are deliberately not holidays**: the day after
Thanksgiving is a session. The Muhurat trading session on 2025-10-21 is modelled
as a special session that overrides the holiday rule for its configured hours.

### 4.3 The never-infer rule

The invariant, stated once:

> A trading date with no obtainable close is `unavailable`, not a holiday.

This is enforced in the classifier, not in the view: `unavailable` and `holiday`
are distinct `DayState` values produced by different code paths. A calendar year
with `missing` coverage contributes no holidays at all, so a data gap cannot
become a holiday claim by way of an empty holiday map.

---

## 5. Caching and the stale contract

### 5.1 Server cache

Per-`(index, calendar month)` in Workers KV, binding `PRICE_CACHE`, key
`hist:{INDEX}:{YYYY-MM}`.

Keying per month bounds both the value size and the write count, and is the shape
the deferred multi-month views need. A request spanning a month boundary touches
two cached months; only the uncovered remainder is fetched upstream.

| Month | TTL | Reason |
|---|---|---|
| Entirely in the past (settled) | **180 days** (`SETTLED_MONTH_TTL_SECONDS`) | Its sessions can never change. |
| Contains the current date (live) | **15 minutes** (`LIVE_MONTH_TTL_SECONDS`) | The only month whose contents still move; a newly settled session becomes visible within a bounded delay. |

"The current month" is resolved against the **exchange's timezone**, so an Indian
session is not over- or under-cached because the worker happens to run in UTC.

Additional guarantees:

- Entries are **validated on read**. A malformed or structurally wrong value is a
  cache *miss*, never a source of fabricated sessions.
- **Provider errors are never cached.** Only a successful, validated fetch is
  written.
- Without the KV binding (local dev, tests, pre-approval) every call is a no-op
  and the endpoint degrades to live-only behaviour.

### 5.2 Stale response

If an upstream fetch fails but a cached month is warm, the endpoint still serves
what it has with `stale: true`. The client renders a "stale" notice and keeps
showing the data, so a provider wobble does not blank a month the reader is
looking at.

If a fetch fails and **no** cache exists for that month, there is nothing honest
to return: when the response would otherwise be empty, the endpoint returns
`503`. A month with genuinely no sessions (a settled month the source answers
with nothing) is a distinct, successful `200` with an empty `sessions` array, and
the UI reports it as empty **without offering a retry** — a retry would invite a
question whose answer cannot change.

### 5.3 Client cache

`useIndexHistory` keys queries on `(indexId, month)` via `@tanstack/react-query`.

| Month | `staleTime` | Refetch on focus / mount / reconnect | `gcTime` |
|---|---|---|---|
| Settled | `Infinity` | No | 24 h |
| Live | 60 s | Yes | 5 min |

This buys de-duplication (rapid prev/next clicks share one in-flight call), an
instant return to a visited month with no request, and per-month loading/error/
stale state the grid renders directly.

### 5.4 Auth, rate limits and secrets

- The endpoint is behind **Firebase authentication** (`requireIdentity`); a
  signed-out request is refused before any work. It is not an unauthenticated
  endpoint.
- Rate limit: **60 requests / 60 s** per identity (`RATE_LIMITS.indexHistory`),
  returning `429` with `Retry-After`.
- A request is validated structurally before reaching the provider: real calendar
  dates (2026-02-30 is rejected), `to >= from`, and a span of at most **92 days**
  (`INDEX_HISTORY_MAX_SPAN_DAYS`).
- Provider credentials, upstream URLs and raw provider error bodies never reach
  the client. The symbol mapping is server-side; the browser sends only an index
  id.
- No API key or secret appears in frontend code. Firebase auth and Cloudflare
  Pages Functions security are unchanged by this feature.

---

## 6. Known limitations

Each of these is a real constraint in the code, not a wish.

1. **One month at a time.** The view navigates month by month. The deferred
   3/6/12-month selection is not implemented. The per-month cache key shape and
   the 92-day max span were chosen so a multi-month view can be added without
   re-architecting, but the selector does not offer it today.
2. **2027 calendars are not yet configured.** `nseHolidays.ts` has no 2027 NSE
   entry and `usHolidays.ts` covers only 2026–2027 (US 2027 is present; NSE 2027
   is missing). From 1 January 2027 an NSE/BSE month reports `missing` coverage
   until the circular is transcribed, and BSE is `provisional` even where NSE is
   `verified` (it shares the NSE list but is not independently verified).
3. **US calendar covers 2026–2027 only.** Any other year reports `missing`
   coverage, so a US month outside those years shows trading days rather than
   holidays rather than inventing a schedule.
4. **Yahoo is the sole source.** There is no fallback provider. If Yahoo is
   unavailable and the cache is cold, the month cannot be shown — the endpoint
   returns `503` and the UI states it plainly. Introducing a second provider would
   create the second source of truth the feature deliberately avoids.
5. **Intraday values never classify a completed session.** Classification uses
   daily closes only. The current date is `pending` while its exchange trades; it
   becomes classifiable only once a close exists. The live CMP is never used as a
   historical closing value.
6. **A month's first session needs the neighbour month.** The client fetches the
   preceding month to supply a baseline. If that fetch fails, the first session
   renders `unavailable` and the monthly return is unavailable — the feature does
   not substitute the first session's own close as a baseline.
7. **Adjacency is by trading session, not calendar date.** Two cells a week apart
   can be adjacent in the return chain. The grid shows calendar dates; the detail
   panel names the baseline date explicitly so the pairing is never implied.
8. **The heat ramp is capped.** `HEAT_PERCENTILE = 0.9`, `HEAT_MIN_BOUND = 0.25`,
   `HEAT_MIN_STEP_PERCENT = 0.15`, `HEAT_STEPS = [-2,-1,0,1,2]`. Colour saturates
   at the bound and does not distinguish further moves beyond it.

---

## 7. Verification and test coverage

| Area | Coverage |
|---|---|
| Daily classification, baseline resolution, day states | `src/lib/market/calendarReturns.test.ts` |
| Monthly summary, compounded vs. summed, partial flag | `src/lib/market/calendarReturns.test.ts` |
| Exchange calendars, coverage levels, holidays | `src/lib/market/tradingCalendar.test.ts` |
| Month grid, Monday-first layout | `src/lib/market/monthGrid.test.ts` |
| Month arithmetic, current-month resolution | `src/lib/market/monthMath.test.ts` |
| Intensity scale, bounds and steps | `src/lib/market/heatScale.test.ts` |
| Registry agreement (client vs. server) | `src/lib/market/indexRegistry.test.ts` |
| Fetch, timeout, payload validation | `src/lib/market/indexHistoryApi` (via `useIndexHistory.test.tsx`) |
| Query keys, refetch policy, de-duplication | `src/hooks/useIndexHistory.test.tsx` |
| View: index switch changes data, currency, grouping and date format together; failure surfaces; signed-out path | `src/components/market-calendar/MarketCalendarView.test.tsx` |
| Mobile sheet differs from desktop, and is not mounted at desktop widths | `src/components/market-calendar/MobileDetailSheet.test.tsx` |
| Tab reachability, lazy chunk, signed-out path | `src/pages/Index.test.tsx` |
| Endpoint: auth, rate limit, validation, cache, stale | `functions/api/index-history.test.ts`, `functions/api/_lib/indexHistory.test.ts`, `kvHistoryCache.test.ts`, `historySchema.test.ts` |

Historical values were additionally checked against an independent public source;
the compared dates, values and source are recorded in
`docs/market-calendar-verification.md`.

---

## 8. Colour, contrast and non-colour cues

The heat ramp is **blue (up) / amber (down)**, deliberately not red/green: a
red/green ramp is unreadable under the most common colour-vision deficiencies.
Hue never stands alone — every rated cell also carries its signed percentage as
text and an accessible label naming the date, direction and close. A reader who
cannot distinguish the two hues loses no information.
