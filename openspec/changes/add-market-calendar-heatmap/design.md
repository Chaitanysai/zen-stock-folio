# Design: Market Calendar Heat Map

## Context

See `proposal.md` — Why, for the motivating gap. The constraints that shape this
design are all pre-existing and were verified by reading the code:

- `functions/api/_lib/` already provides the exact primitives needed: `auth.ts`
  (Firebase ID-token boundary, fail-closed), `ratelimit.ts` (per-user fixed
  window), `upstream.ts` (`fetchJson`, bounded by timeout, returns typed failure
  instead of throwing), `http.ts` (error/JSON/OPTIONS helpers) and
  `kvPriceCache.ts` (the KV cache pattern to mirror).
- `src/lib/market/marketStatus.ts` is an existing, deliberately strict IST
  clock/calendar service. It encodes two rules this feature must not break:
  time reasoning is resolved with `Intl` and never the browser timezone, and
  exchange status derives from the clock + calendar only, never from an API
  response.
- `src/lib/market/nseHolidays.ts` already models coverage as
  `verified | provisional | missing` and fails closed on a missing year.
- The dashboard is a single authenticated route (`src/pages/Index.tsx`) with
  tabs declared in `NAV_GROUPS`; styling lives in one token file
  (`src/styles/dashboard.css`) exposing `--green/--red/--amber` plus `-bg`/`-bd`
  variants, already switched per theme.
- `@tanstack/react-query` is installed and its `QueryClientProvider` is already
  mounted in `App.tsx`, but no component uses it yet.

**Observed upstream behaviour** (probed directly during planning; probe files
removed afterwards). Yahoo's `v8/finance/chart` endpoint, which the existing
`/api/prices` handler already trusts for quotes, returns full daily history when
asked with `period1`/`period2`/`interval=1d`:

| Symbol | Index | Currency | `fullExchangeName` | `exchangeTimezoneName` |
|---|---|---|---|---|
| `^NSEI` | NIFTY 50 | INR | NSE | Asia/Kolkata |
| `^BSESN` | BSE SENSEX | INR | BSE | Asia/Kolkata |
| `^GSPC` | S&P 500 | USD | SNP | America/New_York |
| `^IXIC` | NASDAQ Composite | USD | Nasdaq GIDS | America/New_York |

All four returned 22 sessions for a one-month range with zero null closes, and
the exchange timezone arrives in `meta`, so date resolution needs no hard-coded
offset table. Two behaviours matter for correctness:

1. A range containing no sessions returns **HTTP 200 with `timestamp: null`** —
   not an error — while `meta.regularMarketPrice` is still populated.
2. An unknown symbol returns **HTTP 404** with `chart.error.code = "Not Found"`.

(1) is the trap: naive code reads `meta` and would present today's price as a
historical close for a holiday. (2) is what lets the registry fail honestly.

## Goals / Non-Goals

**Goals:**

- Add the smallest server-side capability that closes the historical-data gap,
  reusing the provider already trusted for quotes, with no new secret.
- Keep the return maths pure and separately testable from all rendering.
- Make the four supported exchanges expressible with the existing coverage
  discipline, without changing what `marketStatus.ts` currently guarantees.
- Fit the dashboard's existing look, tokens and interaction patterns.

**Non-Goals:**

- Any change to the Vercel `api/` rollback path (stays frozen).
- A second data provider, a database of history, or a real-time streaming feed.
- 3/6/12-month period selection (deferred by the proposal; the cache is keyed
  per month precisely so this stays cheap to add later).
- Intraday, minute, or adjusted-total-return series.
- Predicting, back-filling or interpolating a missing session's close.

## Decisions

### D1. Extend the existing Yahoo chart call rather than add a provider

**Decision:** add `GET /api/index-history` which calls the same
`query1.finance.yahoo.com/v8/finance/chart/<symbol>` endpoint already used by
`/api/prices`, but with `period1`/`period2`/`interval=1d` and by reading
`indicators.quote[0].close` instead of only `meta`.

**Why:** the existing handler's `fetchYahooBatch` already contacts this host for
every ticker; it simply discards the series. The provider is therefore already
integrated, already rate-limit-aware, and introduces no new key, host or trust
relationship. Proposal §9 asks for the smallest compatible extension, and this
is it.

**Alternatives considered:** (a) Upstox historical candles — requires a separate
Upstox scope and only covers Indian instruments, so it cannot serve S&P/Nasdaq at
all; (b) a paid index-history API — new secret, new failure domain, and would
contradict the "no second source of truth" rule for no benefit the Yahoo series
does not already provide. Both rejected.

**Consequence accepted:** the feature's availability depends on Yahoo's public
endpoint. That is already true of the app's existing EOD quote path, so this adds
no new kind of dependency.

### D2. The index registry is duplicated deliberately, not shared

**Decision:** the four-index registry exists twice — server-side for the provider
call, client-side for display metadata — with a test asserting the two agree on
ids and currencies.

**Why:** the server must not import from `src/` (different runtime, different
`tsconfig`, and the client must not gain a server dependency), while the client
must render an index label before any network call returns. A shared module would
force one of those.

**Alternatives considered:** a single module imported by both — rejected because
`functions/` and `src/` have separate build targets and the coupling would leak
server-only concerns into the browser bundle. Generating one from the other —
rejected as machinery disproportionate to four static rows.

**Mitigation:** the equality test means drift is a test failure, not a silent bug.

### D3. Cache per (index, month), with settled and live months treated differently

**Decision:** KV key `hist:{INDEX}:{YYYY-MM}`, value the validated session array
plus its fetch time. TTL is long (≈180 days) when the month is entirely in the
past relative to the exchange's clock, and short (≈15 min) for the month
containing the current date. Writes are skipped when the provider response was
not a success.

**Why:** month-navigation is the dominant interaction, and a month's sessions are
immutable once the month ends — so a settled month is a perfect cache entry and
the live month is the only one that needs refreshing. Keying per month (rather
than per arbitrary range) is what bounds both the value size and the write count,
and it is the shape the deferred multi-month views need anyway.

**Alternatives considered:** one blob per index — rebuilt on every session,
thrashes writes. No cache — re-hits the provider on every navigation, which §9
explicitly forbids. A range-keyed cache — unbounded key space from arbitrary
start/end pairs.

**Relationship to the existing cache:** this mirrors `kvPriceCache.ts` in spirit
(TTL'd, validated on read, never caches errors, no-op without the binding) but is
a separate key space and module, because EOD quotes and historical series have
different invalidation rules. Sharing one module would force one policy on both.

### D4. Yesterday's close needs the previous month too

**Decision:** classifying a month's first session requires that session's *prior*
trading day, which may be in the previous month. The client therefore requests
one month, and the calculation layer resolves a missing baseline by fetching the
adjacent month on demand — the hook accepts a `requiresNeighbour` flag rather
than the grid silently showing an unavailable first day.

**Why:** the alternative — always fetching three months to render one — triples
the payload for a value used by a single cell, and §9 asks to avoid excessive
requests when navigating.

**Trade-off:** the first cell of a month can arrive one round-trip later than the
rest. The UI shows that single cell as loading, not unavailable, so it never
misreports a real session as missing.

### D5. Trading-day status comes from the calendar; price presence is separate

**Decision:** each cell is classified by composing two independent inputs: the
exchange calendar (`trading | weekend | holiday`) and the history lookup
(`value | none`). A `trading` date with `none` is the **unavailable** state; a
`holiday` or `weekend` stays non-trading regardless of any value present.

**Why:** this is the single point where the feature could most easily lie. If
missing data were allowed to imply a holiday, the calendar would confidently
report holidays that never happened. Keeping the two inputs orthogonal makes the
wrong answer structurally impossible rather than merely discouraged.

**Consequence:** `src/lib/market/nseHolidays.ts` and `src/lib/market/usHolidays.ts`
are NOT edited. A thin adapter (`src/lib/market/tradingCalendar.ts`) exposes the
exchange-aware classification API the calendar needs by delegating to the
existing calendars (`nseHolidays.ts` for NSE/BSE, `usHolidays.ts` for
NYSE/NASDAQ, `exchangeTime.ts` for `weekdayOf`/`getZonedParts`). There is one
source of truth per exchange; the NSE-specific entry points used by
`marketStatus.ts` and `exchangeStatus.ts` keep working unchanged.

### D5a. Production baseline integration (reconciliation)

The feature was ported onto the current `main` rather than merged as a branch:

- **Calendars are reused, never replaced.** The verified NSE 2026 list (20
  entries) and the verified US 2026–2027 lists remain the data. BSE shares the
  NSE list but is reported `provisional` (no independently verified BSE circular
  in the repo). No rule-derived US year is introduced; an uncovered US year
  reports `missing` as `usHolidays` already does.
- **Auth/transport reuse.** The client calls `apiFetch` (`@/lib/api`), which
  attaches the Firebase ID token via `@/lib/auth/token`; the endpoint itself
  uses production's `requireIdentity`, `checkRateLimit`, `errorResponse` and
  `fetchJson` unchanged.
- **Navigation is additive.** A new `calendar` section id (`/dashboard/market-calendar`)
  is added to `routes.ts` and the Insight group of `nav.ts`; the existing
  `analytics` / `/dashboard/performance` Trade Analytics route is untouched.
  Exhaustive section maps (assistant guidance, suggestions, degraded-router
  aliases) gain the `calendar` key; the section count test moves 14 → 15.
- **Styling is appended, not overwritten.** The `.zf-mc` block is appended to
  production `src/styles/dashboard.css` with production equivalents for three
  tokens the legacy stylesheet lacked (`--ease-route`, `--focus-ring`,
  `hsl(var(--brand))`); all other shared tokens already exist on `:root`.
- **Test shims.** `src/test/setup.ts` gains an `AbortSignal.any` shim (the
  transport combines the caller's signal with its own timeout); the production
  React Query (5.83) types `options` narrowly, so one hook test reads the policy
  fields through a local cast.

### D6. Colour intensity is normalised per displayed month, with a floor

**Decision:** intensity maps magnitude onto a scale whose upper bound is a
percentile (not the maximum) of the displayed month's absolute daily changes,
clamped to a sensible minimum and maximum. Direction is carried by hue (the
existing `--green`/`--red`); magnitude is carried by opacity within that hue.

**Why:** scaling to the true maximum lets one −6% day flatten thirty ±0.3% days
into identical near-neutral cells — useless at a glance. A percentile bound keeps
the bulk of the month differentiated while still rendering an outlier as strong.
The clamp prevents a calm month from making a +0.2% day look dramatic.

**Alternatives considered:** a fixed absolute scale (−3%…+3%) — predictable but
poor on calm months and saturating on volatile ones; linear on max — the flatten
problem above. Per-month normalisation is chosen because the month is the unit
the user is actually comparing.

**Documented, per spec:** the scale, its bound and its clamp are stated in the
legend and in the docs, because "consistent scale, clearly documented" is a
requirement, not an implementation detail.

### D7. The calculation layer is pure and DOM-free

**Decision:** all of daily change, previous-session resolution, classification,
monthly counts and the compounded monthly return live in
`src/lib/market/calendarReturns.ts` and `tradingCalendar.ts`, taking plain
sessions in and returning plain results, with no React or fetch imports.

**Why:** the correctness requirements are the risky part of this feature and are
the easiest thing to test exhaustively. Keeping them free of the view layer means
the calculation tests run in milliseconds under the existing `vitest` setup with
no DOM, and the component tests only need to cover rendering and interaction.

**Verified against real data:** for NIFTY 50 in Nov 2026 the sum of daily changes
is **+12.77%** while the true compounded month return is **+13.44%**. The two
figures the spec requires be distinguishable differ by two-thirds of a percentage
point on real data, so the distinction is not theoretical.

The figures are computed from the 19 published sessions of that month (measured
from the 30 Oct 2026 close of 23053.0996 to the 30 Nov 2026 close of 26150.5508 —
2,3097.4512 points): the month return is that end-over-start ratio, and the sum is
the arithmetic total of the 19 daily percentages. An earlier draft of this section
recorded +11.56%/+11.09%; that pair was not reproducible from the series and is
superseded. The assertion to match lives in `calendarReturns.test.ts`.

**The same series is the evidence for D5.** Two ordinary Tuesdays, 2026-11-10 and
2026-11-24, carry no holiday and no published session. Real market data therefore
produces exactly the case the invariant exists for — a trading day whose price is
missing — and that month is genuinely `partial`.

### D8. Return the endpoint's own staleness, honestly

**Decision:** the response carries a `stale` flag and the original fetch time
whenever cached data is served after an upstream failure. The client renders a
visible non-current indicator; it never labels cached data as live.

**Why:** consistent with `/api/prices`, which already ships `stale` and per-entry
`asOf` for exactly this reason. Reusing the established contract keeps the two
endpoints' behaviour learnable once.

### D9. Neutral is a first-class state, not a rounding artefact

**Decision:** a session whose close exactly equals its baseline is classified
`neutral` and rendered distinctly from both green and red. It is only neutral on
an exact match; a tiny non-zero change is still directional.

**Why:** the spec names unchanged as its own display state. Treating it as "very
faint green" would make a genuinely flat session indistinguishable from a
marginal gain.

### D10. Use the mounted React Query provider for month caching and dedupe

**Decision:** `useIndexHistory` is built on `@tanstack/react-query`, keyed by
`(indexId, month)`, with the client cache set to never refetch a settled month
and to refetch the live month on focus.

**Why:** the provider is already mounted and otherwise unused; it gives
request de-duplication (rapid prev/next clicking cannot stampede the endpoint),
a per-month client cache that makes navigation instant, and loading/stale/error
states for free — all three of which §9 asks for. The alternative, hand-rolled
`useState` + `useEffect` fetching, would reimplement that and is what the
existing `useLivePrices` hook does for a genuinely simpler polling case.

## Risks / Trade-offs

- **Yahoo changes or throttles the chart endpoint** → the endpoint already
  handles upstream failure honestly and serves stale-labelled cache; the four
  symbols are covered by a registry-equality test, and a history-less index
  degrades to the unavailable state rather than to invented values.
- **A no-session range returns 200 with a null series, not an error** → the
  parser treats a null/empty series as "no sessions" and **never** falls back to
  `meta.regularMarketPrice`. This is the specific trap observed during planning
  and it gets a dedicated regression test.
- **Holiday calendars go stale annually** → the existing `verified |
  provisional | missing` coverage model is reused, so an unverified year surfaces
  a caveat in the UI instead of silently mis-labelling days. In production, NSE
  2026 is verified (20 entries); NSE 2027 and any uncovered US year are missing
  and present as such, not as "no holidays". BSE shares the NSE list but is
  reported provisional.
- **US holidays are extensive and rule-based** (e.g. Thanksgiving, Juneteenth,
  observed-day shifting) → production's `usHolidays.ts` holds the verified
  2026–2027 lists; no second rule-derived calendar is introduced, so there is
  nothing to drift from the checked-in data. The adapter reports whatever
  coverage `usHolidays` states.
- **A duplicate registry could drift** → the equality test in D2 fails loudly.
- **Per-month normalisation makes two months' colours non-comparable** → accepted
  deliberately; the legend states the scale is per month, and the day detail
  always gives the exact percentage, so no judgement depends on colour alone.
- **First-cell baseline needs the neighbouring month** → one extra request per
  month boundary, bounded to a single cell and cached like any other month.
- **Timezone correctness** → dates are resolved in the exchange's timezone from
  `meta.exchangeTimezoneName`, never the viewer's, so an Indian session does not
  shift a day for a US viewer.

## Migration Plan

Additive and independently revertable:

1. Land the backend (registry, cache, endpoint, tests) — inert to the running
   app, since nothing calls it yet.
2. Land the shared calculation + calendar modules and their tests — still inert.
3. Land the hook and the Market Calendar tab — the feature becomes reachable.
4. Update `docs/`.

**Rollback:** each step is a separate concern with no data migration and no
schema change; reverting the frontend step removes the tab and leaves the
endpoint unused but harmless. The Vercel `api/` path is untouched throughout.

**No deployment or configuration change is included.** The KV binding
(`PRICE_CACHE`) is reused if present; without it the history cache degrades to
no-cache, matching the existing cache's documented behaviour, so this change
requires no new Cloudflare resource and no secret.

## Open Questions

- Which precise percentile and clamp bounds read best on real months — to be
  settled by looking at actual rendered months during implementation, without
  changing the scale's documented definition.
- Whether the 2026 US holiday list should ship `verified` or `provisional` —
  resolved by the production baseline: `usHolidays.ts` marks 2026 and 2027
  `verified` and the adapter surfaces that as-is.
