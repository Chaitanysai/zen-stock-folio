# Tasks

## 1. Server: index registry and shared history types

- [x] 1.1 Add `functions/api/_lib/indexRegistry.ts` defining exactly four ids — `NIFTY50` (`^NSEI`, NIFTY 50, INR, NSE, `en-IN`), `SENSEX` (`^BSESN`, BSE SENSEX, INR, BSE, `en-IN`), `SP500` (`^GSPC`, S&P 500, USD, NYSE, `en-US`), `NASDAQ` (`^IXIC`, NASDAQ Composite, USD, Nasdaq, `en-US`) — and verify a unit test asserts each id resolves to its symbol, currency, calendar and locale, and that an unknown id resolves to nothing
- [x] 1.2 Add the history request/response schemas to `functions/api/_lib/types.ts` (index id, inclusive `from`/`to`, session `{date, close}`, plus index, currency, `cached`, `stale`, `fetchedAt`), and verify the schema test covers a valid payload, a missing id, an unparseable date and an end-before-start range
- [x] 1.3 Register `indexHistory` in `functions/api/_lib/ratelimit.ts` with a documented per-minute budget, and verify the existing rate-limit tests still pass and a new test proves the budget rejects with a `Retry-After` value

## 2. Server: upstream history fetch and value validation

- [x] 2.1 Add `functions/api/_lib/indexHistory.ts` that builds the `v8/finance/chart` URL with `period1`/`period2`/`interval=1d` for a registered symbol and returns the raw payload via the existing `fetchJson`, and verify a unit test asserts the URL carries the resolved symbol and the exact request range
- [x] 2.2 Parse `timestamp` + `indicators.quote[0].close` into sessions, resolving each date in `meta.exchangeTimezoneName` via `Intl`, and verify a test proves a session date does not shift when the process timezone is not the exchange's
- [x] 2.3 Reject any session whose close is null, non-numeric, non-finite or not greater than zero, and verify the validation tests cover each rejection case and that a payload with all values unusable is reported as a failed fetch rather than an empty success
- [x] 2.4 Treat a null or empty `timestamp` series as **no sessions** (a valid empty result) and verify the regression test asserts the parser never falls back to `meta.regularMarketPrice` when the series is null
- [x] 2.5 Map an upstream 404 / `chart.error` to a null result distinguishable from a transport failure, and verify a test covers the unknown-symbol response shape

## 3. Server: per-month cache

- [x] 3.1 Add `functions/api/_lib/kvHistoryCache.ts` with key `hist:{INDEX}:{YYYY-MM}`, a long TTL for months entirely in the past and a short TTL for the month containing the current date, both resolved against the exchange's timezone, and verify tests assert the key shape and the TTL selected for a settled versus a live month
- [x] 3.2 Implement read-with-validation that discards a malformed or out-of-range stored entry, and verify a test proves a corrupted KV value is treated as a cache miss
- [x] 3.3 Skip writes when the upstream response was not a successful validated fetch, and verify a test proves an upstream failure leaves KV untouched
- [x] 3.4 Degrade to no-cache when the KV binding is absent, and verify a test proves the handler still returns sessions with no binding present

## 4. Server: `/api/index-history` endpoint

- [x] 4.1 Add `functions/api/index-history.ts` following the `prices.ts` handler shape — `onRequestGet` plus `onRequestOptions`, Zod-validated query, `requireIdentity` first, then rate limit — and verify `functions/api/_lib/testHelpers.ts`-based tests assert 401 without a token and that no upstream fetch happens on that path
- [x] 4.2 Reject a malformed request (missing/unknown index id, unparseable date, end before start) with a client error naming the offending field, and reject a range beyond the documented maximum span with a client error stating that maximum, and verify both branches have tests
- [x] 4.3 Return sessions ordered by date ascending, omitting non-trading dates rather than emitting placeholders or zeros, and verify a test over a range containing a weekend and a holiday proves no such date appears
- [x] 4.4 Serve cached data on an upstream failure with `stale: true` and the original `fetchedAt`, returning an unavailable status with no invented values when no cache exists, and verify tests cover both branches
- [x] 4.5 Assert the response body carries only index metadata and session values, and verify a test proves no credential, upstream URL or provider error body appears in any response

## 5. Shared: trading calendars

- [x] 5.1 Generalise the holiday shape in `src/lib/market/` to a per-exchange calendar holding its holidays, special sessions and `verified | provisional | missing` year coverage, preserving the existing NSE entries and the current behaviour of `marketStatus.ts`, and verify the existing market-status tests pass unchanged
- [x] 5.2 Populate the US calendar for NYSE and Nasdaq, deriving rule-based holidays (nth-weekday and observed-day shifts) in code rather than enumerating every date, and verify tests cover a fixed-date holiday, a floating holiday, an observed shift landing on a weekend and a year with no entry reported as missing
- [x] 5.3 Classify a date as trading or non-trading with weekend or named-holiday as the reason, and verify tests cover a Saturday, a Sunday, a weekday holiday and an ordinary weekday
- [x] 5.4 Make a special session override the regular rules, and verify a test proves the existing 2025-10-21 Muhurat session is treated as a trading day while the following date is not
- [x] 5.5 Expose the coverage signal so a consumer can present a caveat, and verify a test proves the already-provisional 2026 NSE year is reported as provisional and a year absent from the calendar as missing

## 6. Shared: return calculations

- [x] 6.1 Add `src/lib/market/calendarReturns.ts` with the daily change as `((close − previousClose) / previousClose) × 100` and the point difference, and verify tests cover +1%, −1%, an exact-match 0.00% classified neutral, and a 97-point move on a base of 3 computed without intermediate rounding
- [x] 6.2 Resolve the baseline as the most recent earlier session that actually traded, and verify tests prove the baseline skips a weekend, skips one and several consecutive holidays, and resolves into the previous month for a month's first trading day
- [x] 6.3 Report an unavailable change when no earlier session is obtainable or the resolved baseline is zero, absent or non-numeric, and verify tests prove no non-finite or infinite value is ever produced
- [x] 6.4 Mark the current date pending while its exchange is genuinely trading, using the existing exchange-status clock, and verify a test proves today is not classified positive or negative during an open session while a closed exchange still classifies it
- [x] 6.5 Compute the monthly movement as the change from the close of the session preceding the month's first available session to the last available session's close, and verify a test on the real NIFTY 50 Nov 2026 series asserts **+13.44%** compounded against the **+12.77%** sum of daily changes (the +11.56%/+11.09% pair originally recorded here was not reproducible from the series; see design D7)
- [x] 6.6 Compute the positive/negative/unchanged counts excluding unavailable sessions plus the best and worst session with a deterministic tie-break, and verify tests cover a normal month, a month with unavailable sessions excluded from the counts, and a month with no classified sessions reporting no best or worst rather than zero
- [x] 6.7 Flag partial data when the month is the current month or an expected session could not be classified, and verify tests cover both triggers

## 7. Client data layer

- [x] 7.1 Add `src/lib/market/indexRegistry.ts` with the four display entries, and verify a test asserts its ids and currencies match `functions/api/_lib/indexRegistry.ts` so the two cannot drift
- [x] 7.2 Add `useIndexHistory` under `src/hooks/` on `@tanstack/react-query`, keyed `(indexId, month)`, never refetching a settled month and refetching the live month on focus, and verify tests prove a repeated call for the same month issues one request and that navigating away and back does not refetch a settled month
- [x] 7.3 Resolve a missing first-session baseline by requesting the adjacent month on demand and exposing the loading state of that single cell, and verify a test proves the first cell of a month shows loading rather than unavailable while the neighbour is in flight
- [x] 7.4 Surface loading, error, empty and stale state from the hook, and verify tests cover an upstream failure with and without cached data

## 8. Client: calendar grid and heat scale

- [x] 8.1 Add the month-grid builder producing Monday-first weeks with leading and trailing positions empty, and verify tests cover a month starting on each weekday, 28/29/30/31-day months, and February in a leap and a non-leap year
- [x] 8.2 Add the bounded per-month intensity scale with a documented percentile bound and clamp, and verify tests prove a larger move maps to a stronger step, that one outsized session leaves smaller moves distinguishable from neutral, and that equal-magnitude opposite signs never share a hue
- [x] 8.3 Render `src/components/market-calendar/` grid primitives using only `dashboard.css` tokens, and verify a test asserts every cell state maps to a token-backed class rather than a hard-coded colour
- [x] 8.4 Render the month/year heading and the Mon–Sun weekday headings with correct column alignment, and verify a rendered test asserts each date appears under its true weekday
- [x] 8.5 Implement the seven cell states — positive, negative, unchanged, weekend, holiday, unavailable, pending — and verify a test asserts weekend, holiday and unavailable are mutually distinguishable and that a holiday with an incidental price value stays a holiday
- [x] 8.6 Add signed percentage text and accessible labels naming date, state and change, and verify tests assert a cell is keyboard-focusable, activatable, and carries a label conveying its state without relying on colour

## 9. Client: selector, navigation and states

- [x] 9.1 Add the index selector offering all four indices with one selected by default loading without further action, and verify a rendered test asserts switching updates data, currency and number formatting together
- [x] 9.2 Add previous-month, next-month and current-month navigation with the selected index preserved, and verify tests cover both directions, the shortcut, and December↔January year rollover
- [x] 9.3 Render the legend covering the five-step scale plus weekend, holiday and unavailable, and verify a test asserts every state the grid can produce has a legend entry
- [x] 9.4 Render distinct loading, empty, index-unavailable and stale states, and verify tests assert a loading month shows a spinner-like state rather than blank cells and that an unavailable index is not rendered as all-non-trading

## 10. Client: month summary and session detail

- [x] 10.1 Add the month summary showing counts, best and worst session and the compounded monthly movement, labelled so it cannot be read as a sum of daily changes, and verify a rendered test asserts the compounded figure and the partial marker appear for the current month
- [x] 10.2 Render the summary's empty state when no session is classifiable, and verify a test asserts no zeros implying real results are shown
- [x] 10.3 Add the session detail panel with full date, index, baseline date and close, selected close, point change, percentage change and classification, and verify a rendered test asserts each field is present for a classified session
- [x] 10.4 Format values with Indian digit grouping for the Indian indices and US grouping for the US indices, and verify tests assert the same number renders differently per index
- [x] 10.5 Handle selection of an unavailable or non-trading cell by stating no result is available, highlight the selected cell, and close the panel without losing month or index context, and verify tests cover all three behaviours

## 11. Client: responsiveness, theme and dashboard integration

- [x] 11.1 Present the session detail as a bottom sheet at mobile widths reusing the dashboard's existing overlay pattern, and verify a rendered test asserts the mobile surface differs from the desktop one
- [x] 11.2 Make the summary compact and the grid free of horizontal overflow at 360, 390, 768, 1024 and 1440px, and verify browser screenshots at each width *(real Chromium capture at all five widths in both themes, `.qa-calendar/shots/calendar-<width>-<theme>.png`; `documentElement.scrollWidth === innerWidth` and no element wider than the viewport at every width. This check found a real defect: at 360px `.zf-mc-legend-group` was 378px wide and clipped its last swatches because the group could not wrap internally — fixed with `flex-wrap: wrap` in `src/styles/dashboard.css`)*
- [x] 11.3 Verify contrast and legibility in both themes, and state non-colour cues are present, by capturing dark and light screenshots at desktop and mobile widths *(420 computed-style contrast samples across all ten captures, every one ≥4.5:1 — lowest is the 16px cell text at 17.69:1; dark and light screenshots at 360/390/768/1024/1440px. Non-colour cues confirmed as three independent channels: 22 of 31 cells print a signed percentage as text, every cell carries a `role="gridcell"` accessible name naming date, change and close (e.g. "1 December 2026: −3.08%, closed at ₹24,157.61."), and each state has a distinct class with its own treatment — hatch for holiday, dimmed day number for weekend. Hue is never the sole carrier, which is why the ramp is blue/amber rather than red/green)*
- [x] 11.4 Add the Market Calendar tab to the Analytics group in `src/pages/Index.tsx` and lazy-load the view, and verify the tab is unreachable when signed out and that no index request is issued on the signed-out path *(tab, lazy chunk and signed-out path covered by rendered tests in `src/pages/Index.test.tsx`; the 360-1440px and theme captures remain under 11.2, 11.3 and 11.5)*
- [x] 11.5 Confirm the view uses only shared dashboard tokens and matches the card, header, control and spacing patterns of the neighbouring panels, and verify by comparing screenshots against an existing Analytics panel *(static audit of all 491 calendar declarations: 39 shared dashboard tokens referenced, 10 local `--mc-*` properties defined, zero undefined tokens; the only colour literals are the 11 heat-ramp hues, documented in the `--mc-*` block with their colour-vision rationale. Live check reads the computed styles the browser applies and compares them against the token values — 8/8 match: card surface `--bg-card`, border `--bd-100`, radius `--r-md`, title `--tx-900` at weight 650 with `-.01em` tracking, description `--tx-500`, scope label `--tx-400`. The card/header pattern mirrors `.zf-card`/`.zf-card-head`; the title takes 15px against `.zf-card-title`'s 13.5px because it carries the panel heading)*

## 12. Integration verification

- [x] 12.1 Run the full existing test suite and confirm no regressions outside the new feature, reporting any failure with its output
- [x] 12.2 Run the TypeScript check, lint and a production build, redirecting verbose output to a log and reporting only failing lines with context
- [x] 12.3 Verify real historical closes for one Indian and one US index against an independent source and record the source and the compared values in `docs/` *(`docs/market-calendar-verification.md`; NIFTY 50 against the NSE official archive `nsearchives.nseindia.com` `ind_close_all_<DDMMYYYY>.csv` and S&P 500 against FRED series `SP500` — 6 of 6 sessions exact to the paisa/cent on three ordinary mid-week dates spread across Oct–Nov 2025, plus FRED's whole Oct–Nov 2025 window matching row for row. Scope is deliberately narrow and stated as such: 2 of the 4 registry indices are covered, `^BSESN` and `^IXIC` remain unchecked, and every blocked or unreliable source is listed with the reason)*
- [x] 12.4 Exercise the feature end to end in a browser — index switch, month navigation, current-month shortcut, day selection, detail close — at desktop and mobile widths, and record the results as the QA evidence for the final report *(real Chromium run against the DEV harness at 1440px and 390px, zero console or page errors. Index switch drives currency and number formatting together; prev/next month move the grid and preserve the selected index; the current-month shortcut returns to the opening month; day selection opens the desktop detail panel on one surface and the mobile bottom sheet on the other, with the close control collapsing it to the empty state. "Next month" is not merely unresponsive but genuinely `disabled` at the exchange's current month, asserted by reading `disabled` rather than by observing that a click did nothing)*

## 13. Documentation

- [x] 13.1 Document the feature architecture and the data source with its index-to-symbol, currency and calendar mappings, and verify the mapping table matches `functions/api/_lib/indexRegistry.ts` line for line *(verified: all four registry rows (id, symbol, name, currency, exchange, locale) match `functions/api/_lib/indexRegistry.ts` programmatically, and the client registry agrees on ids)*
- [x] 13.2 Document the daily-return formula, the previous-session resolution rules and the compounded-versus-summed monthly distinction, and verify the documented formula is the one the implemented `calendarReturns.ts` evaluates *(verified: the documented formula is `changeAgainst` in `calendarReturns.ts`, and the compounded/summed distinction matches `computeMonthSummary`)*
- [x] 13.3 Document the chosen adjusted-versus-unadjusted close convention per index and the reasoning, and verify the statement covers all four indices *(verified: all four indices are unadjusted close; stated in the registry headers and the doc, with the reasoning)*
- [x] 13.4 Document the exchange-calendar handling including coverage levels and the never-infer-a-holiday-from-missing-data rule, and verify it names the holiday sources used *(verified: coverage levels and sources named (NSE circular URL for 2025/2026; rule-derived NYSE/Nasdaq from 2022))*
- [x] 13.5 Document the caching behaviour, TTLs and the stale-data contract, and the known limitations (including the deferred 3/6/12-month selection), and verify each documented limit corresponds to a real constraint in the code *(verified: TTLs, KV key shape, stale contract and every stated limitation checked against the code)*

## 14. Production baseline integration (feat/market-calendar-integration)

- [x] 14.1 Port the backend onto the production `functions/` layout: add `index-history.ts`, `_lib/{indexRegistry,indexHistory,kvHistoryCache,historySchema}.ts` and their tests; add `IndexHistoryQuery/Session/Response` to `_lib/types.ts` and `RATE_LIMITS.indexHistory` to `_lib/ratelimit.ts`; leave production's `auth/http/upstream/kvPriceCache/ratelimit` untouched. *(all 99 calendar Functions tests pass against production `requireIdentity`/rate-limit/`fetchJson`; full Functions suite 45 files / 563 tests pass)*
- [x] 14.2 Extend the shared Functions test helper `kvBinding` to model the single-key `get` overload the history cache uses, while preserving the batch `get(keys[]) -> Map` behaviour existing tests rely on. *(all existing Functions tests still pass)*
- [x] 14.3 Reconcile exchange calendars with production instead of carrying the reference worktree's copies: write `src/lib/market/tradingCalendar.ts` as an adapter over `nseHolidays.ts`, `usHolidays.ts` and `exchangeTime.ts`; keep `nseHolidays.ts`/`usHolidays.ts`/`exchangeStatus.ts`/`exchangeTime.ts`/`sessions.ts`/`marketStatus.ts` unedited. Verified NSE 2026 (20 entries) and US 2026/2027 are reported verified; BSE reports provisional (shares the NSE list); uncovered years report missing. *(31 adapter tests pass; existing exchangeStatus/marketStatus/sessions suites unchanged and green)*
- [x] 14.4 Adapt the client transport to production's auth architecture: `indexHistoryApi.ts` calls `apiFetch` (`@/lib/api`) so the active Firebase token is attached by `@/lib/auth/token`; update the hook/view tests to mock `@/lib/auth/token`. *(16 hook tests + 9 view tests pass)*
- [x] 14.5 Add the Market Calendar as an additive navigation section: `calendar` section id in `routes.ts` with slug `/dashboard/market-calendar`, an Insight-group entry beside `analytics` in `nav.ts`, `PAGE_TITLES` entry, lazy `MarketCalendarView` render in `Index.tsx`; keep `/dashboard/performance` Trade Analytics unchanged; add `calendar` to exhaustive assistant maps and move the section-count assertions 14 → 15. *(Index tests incl. new calendar nav/direct-URL tests pass; routes/assistant tests pass)*
- [x] 14.6 Append the `.zf-mc` block to production `src/styles/dashboard.css`, mapping three legacy tokens to production equivalents (`--ease-route`, `--focus-ring`, `hsl(var(--brand))`); scope the responsive-layout stylesheet test to the calendar section so production's earlier 640px block cannot shadow it. *(heatScale, cellStates, Legend, CalendarStates, responsiveLayout stylesheet tests pass)*
- [x] 14.7 Reconcile tests with the verified production calendar: Nov 2026's 10th (Diwali-Balipratipada) and 24th (Guru Nanak Gurpurb) are holidays, not unavailable gaps; move the "trading day with no close" cases to a non-holiday weekday (2026-08-11) and assert the verified-month summary/flags. *(52 calendarReturns tests pass)*
- [x] 14.8 Add the `AbortSignal.any` jsdom shim to `src/test/setup.ts` (transport timeout combination) and cast the React Query 5.83 `options` read in the hook test so `tsc -p tsconfig.app.json` passes.
- [x] 14.9 Browser QA on the production baseline (auth-stubbed Vite harness + mocked `/api/index-history`): 1440/768/390/360, light/dark, all four indices, month navigation, states, Analytics nav & direct route, Trade Analytics regression. *(harness `ledger-qa.local/market-calendar-qa.mjs`, screenshots under `ledger-qa.local/market-calendar-qa/`; all scenarios passed with 0 page errors; the only console noise is the harness's own aborted Google-Fonts request and a deliberately 503-stubbed non-calendar `/api/*`)*
- [x] 14.10 Run the full validation gate on the integrated worktree: calendar unit/component/hook/Functions tests, exchange-calendar regression tests, auth/API tests, `tsc` app/node/functions, scoped ESLint, full Vitest, production build, strict OpenSpec validation. *(calendar: 134 unit + 125 component/hook + 99 Functions pass; exchange-calendar regression 66 pass; full web suite 126 files / 1303 tests pass, 3 emulator suites skipped by design; Functions suite 45 files / 563 tests pass; `tsc` app/node/functions pass; scoped ESLint 0 errors / 10 react-refresh warnings; `npm run build` + `wrangler pages functions build` pass; `openspec validate --strict` valid)*

## Workflow follow-up

- Archive the change with `/opsx:archive` only after the user's review requirements are satisfied.
- Do not commit, push, merge into `main`, change Cloudflare production configuration or deploy until the user gives explicit approval.
- The existing 11.2/11.3/12.4 evidence was captured on the reference worktree; the production-baseline QA is tracked in 14.9/14.10.
