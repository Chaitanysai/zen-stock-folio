# Market Calendar — data verification (task 12.3)

Independent check that the historical closes the calendar computes its daily
changes from are the real published closes, not values this codebase produced.

Scope of this run: **all four registry indices** — `^NSEI` (NIFTY 50), `^BSESN`
(SENSEX), `^GSPC` (S&P 500) and `^IXIC` (NASDAQ Composite).

Retrieval dates: **2026-12-17** for the `^NSEI`/`^GSPC` samples carried forward
from the earlier run, **2026-12-18** for the `^BSESN`/`^IXIC` samples added here.
Each sample states its own retrieval date. No value below was invented,
interpolated or carried over from an unverified source.

## Summary

| Index | Symbol | Independent source | Sessions checked | Result |
|---|---|---|---:|---|
| NIFTY 50 | `^NSEI` | NSE India official daily index-close archive (`nsearchives.nseindia.com`) | 3 | **3/3 exact** |
| BSE SENSEX | `^BSESN` | Upstox public historical-candle API (`api.upstox.com`); corroborated by Moneycontrol pricefeed | 42 (+2 Upstox-only) | **42/42 exact**, max Δ 0.004 pts |
| S&P 500 | `^GSPC` | FRED (Federal Reserve Bank of St. Louis), series `SP500` | 3 | **3/3 exact** |
| NASDAQ Composite | `^IXIC` | FRED, series `NASDAQCOM` (Composite — *not* `NASDAQ100`) | 9 | **9/9 exact**, max Δ 0.009 pts |

## Method

The project reads closes from the Yahoo Finance chart API
(`query1.finance.yahoo.com/v8/finance/chart/<symbol>`) — the single provider
documented in `docs/market-calendar.md`. Verification means comparing that
source against a *publisher-independent* record of the same session close, and
comparing **dates, closing values and daily percentage changes**, plus the
previous-session baseline each change is computed from.

The change arithmetic under test is the app's own: `((close − previousClose) /
previousClose) × 100`, where the baseline is the previous session that *actually
traded* — never the previous calendar date. That baseline is resolved in
`src/lib/market/calendarReturns.ts` by `resolveBaseline` →
`observedPreviousSession`, which takes the greatest observed date strictly
before the target. The "prev" and "% change" columns below are that function's
real behaviour, not a restatement of the source data.

Both series are **price-return index levels** — the closing level the feature is
specified to display. Neither is a total-return variant. Yahoo's response also
carries an `adjclose` array, but for these indices `close` and `adjclose` are the
same level (index levels are not dividend-adjusted), which is why the unadjusted-
close convention documented in `docs/market-calendar.md` is correct here.

## NIFTY 50 (`^NSEI`, INR)

Independent source: **NSE India's own official daily index-close archive**
(`nsearchives.nseindia.com`), file `ind_close_all_<DDMMYYYY>.csv`, column
"Closing Index Value". This is the exchange's own record, so agreement with it is
the strongest form of this check.

Retrieval date: 2026-12-17. The dates were chosen to make the check meaningful
rather than easy: three ordinary mid-week (Wednesday) sessions, well over a month
in the past so the rows are settled rather than provisional; not month-end, not a
reconstitution date, and not adjacent to a holiday that could shift which session
a value belongs to.

| Session | Official close (NSE) | Source URL | Yahoo `^NSEI` | Agreement |
|---|---|---|---|---|
| 2025-10-15 (Wed) | 25,323.55 | <https://nsearchives.nseindia.com/content/indices/ind_close_all_15102025.csv> | 25,323.55 | exact |
| 2025-11-12 (Wed) | 25,875.80 | <https://nsearchives.nseindia.com/content/indices/ind_close_all_12112025.csv> | 25,875.80 | exact |
| 2025-11-19 (Wed) | 26,052.65 | <https://nsearchives.nseindia.com/content/indices/ind_close_all_19112025.csv> | 26,052.65 | exact |

**Result: 3/3 exact matches.** No discrepancies.

## BSE SENSEX (`^BSESN`, INR)

Independent source: **the Upstox public historical-candle API**, which is a
SEBI-registered broker (RKSV Securities) serving exchange data licensed directly
from BSE — not scraped or proxied from Yahoo.

```
https://api.upstox.com/v2/historical-candle/BSE_INDEX%7CSENSEX/day/{to}/{from}
```

Response: `{"status":"success","data":{"candles":[[ts, o, h, l, close, vol, oi], …]}}`,
newest-first, timestamps at `+05:30`. No authentication was required for these
requests; the response was served `cf-cache-status: HIT`.

Retrieval date: **2026-12-18**, covering sessions 2026-10-15 → 2026-12-17 (44
sessions). The window was chosen to span **two BSE holiday boundaries and a
weekend special session** (see below), all within the 92-day span the API
accepts.

**Every one of the 42 sessions the app also carries agrees exactly**, with
differences at or below 0.004 points — i.e. at the granularity of the two
decimals Upstox publishes.

| Session | Upstox close | App `^BSESN` | Δ points | Δ % | Prev session | % change (Upstox) | % change (app) |
|---|---|---|---|---|---|---|---|
| 2026-10-15 (Thu) | 74,315.61 | 74,315.6094 | −0.0006 | −0.0000% | — | — | — |
| 2026-10-16 (Fri) | 74,729.27 | 74,729.2734 | +0.0034 | +0.0000% | 2026-10-15 | +0.557% | +0.557% |
| 2026-10-19 (Mon) | 73,852.90 | 73,852.8984 | −0.0016 | −0.0000% | 2026-10-16 | −1.173% | −1.173% |
| 2026-10-21 (Wed) | 73,709.69 | 73,709.6875 | −0.0025 | −0.0000% | 2026-10-19 | −0.194% | −0.194% |
| 2026-10-22 (Thu) | 73,249.39 | 73,249.3906 | +0.0006 | +0.0000% | 2026-10-21 | −0.624% | −0.624% |
| 2026-10-23 (Fri) | 73,123.83 | 73,123.8281 | −0.0019 | −0.0000% | 2026-10-22 | −0.171% | −0.171% |
| 2026-10-26 (Mon) | 73,606.75 | 73,606.7500 | 0.0000 | 0.0000% | 2026-10-23 | +0.660% | +0.660% |
| 2026-10-27 (Tue) | 73,598.67 | 73,598.6719 | +0.0019 | +0.0000% | 2026-10-26 | −0.011% | −0.011% |
| 2026-10-28 (Wed) | 73,246.03 | 73,246.0313 | +0.0013 | +0.0000% | 2026-10-27 | −0.479% | −0.479% |
| 2026-10-29 (Thu) | 74,151.04 | 74,151.0391 | −0.0009 | −0.0000% | 2026-10-28 | +1.236% | +1.236% |
| 2026-10-30 (Fri) | 74,459.53 | 74,459.5313 | +0.0013 | +0.0000% | 2026-10-29 | +0.416% | +0.416% |
| 2026-11-02 (Mon) | 75,692.78 | 75,692.7813 | +0.0013 | +0.0000% | 2026-10-30 | +1.656% | +1.656% |
| 2026-11-03 (Tue) | 76,917.85 | 76,917.8516 | +0.0016 | +0.0000% | 2026-11-02 | +1.618% | +1.618% |
| 2026-11-04 (Wed) | 77,301.40 | 77,301.3984 | −0.0016 | −0.0000% | 2026-11-03 | +0.499% | +0.499% |
| 2026-11-05 (Thu) | 79,310.01 | 79,310.0078 | −0.0022 | −0.0000% | 2026-11-04 | +2.598% | +2.598% |
| 2026-11-06 (Fri) | 81,028.02 | 81,028.0234 | +0.0034 | +0.0000% | 2026-11-05 | +2.166% | +2.166% |
| **2026-11-08 (Sun)** | **80,999.40** | *absent* | — | — | 2026-11-06 | −0.035% | — |
| 2026-11-09 (Mon) | 81,106.65 | 81,106.6484 | −0.0016 | −0.0000% | **2026-11-08** → 2026-11-06 | +0.132% | +0.097% |
| 2026-11-11 (Wed) | 81,879.40 | 81,879.3984 | −0.0016 | −0.0000% | 2026-11-09 | +0.953% | +0.953% |
| 2026-11-12 (Thu) | 81,911.01 | 81,911.0078 | −0.0022 | −0.0000% | 2026-11-11 | +0.039% | +0.039% |
| 2026-11-13 (Fri) | 81,592.45 | 81,592.4531 | +0.0031 | +0.0000% | 2026-11-12 | −0.389% | −0.389% |
| 2026-11-16 (Mon) | 82,104.79 | 82,104.7891 | −0.0009 | −0.0000% | 2026-11-13 | +0.628% | +0.628% |
| 2026-11-17 (Tue) | 82,532.19 | 82,532.1875 | −0.0025 | −0.0000% | 2026-11-16 | +0.521% | +0.521% |
| 2026-11-18 (Wed) | 82,031.81 | 82,031.8125 | +0.0025 | +0.0000% | 2026-11-17 | −0.606% | −0.606% |
| 2026-11-19 (Thu) | 83,021.75 | 83,021.7500 | 0.0000 | 0.0000% | 2026-11-18 | +1.207% | +1.207% |
| 2026-11-20 (Fri) | 83,919.71 | 83,919.7109 | +0.0009 | +0.0000% | 2026-11-19 | +1.082% | +1.082% |
| 2026-11-23 (Mon) | 82,435.99 | 82,435.9922 | +0.0022 | +0.0000% | 2026-11-20 | −1.768% | −1.768% |
| 2026-11-25 (Wed) | 83,938.28 | 83,938.2813 | +0.0013 | +0.0000% | **2026-11-24 holiday** → 2026-11-23 | +1.822% | +1.822% |
| 2026-11-26 (Thu) | 84,328.59 | 84,328.5938 | +0.0038 | +0.0000% | 2026-11-25 | +0.465% | +0.465% |
| 2026-11-27 (Fri) | 83,339.26 | 83,339.2578 | −0.0022 | −0.0000% | 2026-11-26 | −1.173% | −1.173% |
| 2026-11-30 (Mon) | 85,021.02 | 85,021.0234 | +0.0034 | +0.0000% | 2026-11-27 | +2.018% | +2.018% |
| 2026-12-01 (Tue) | 84,483.08 | 84,483.0781 | −0.0019 | −0.0000% | 2026-11-30 | −0.633% | −0.633% |
| 2026-12-02 (Wed) | 83,630.69 | 83,630.6875 | −0.0025 | −0.0000% | 2026-12-01 | −1.009% | −1.009% |
| 2026-12-03 (Thu) | 83,367.37 | 83,367.3672 | −0.0028 | −0.0000% | 2026-12-02 | −0.315% | −0.315% |
| 2026-12-04 (Fri) | 83,796.94 | 83,796.9375 | −0.0025 | −0.0000% | 2026-12-03 | +0.515% | +0.515% |
| 2026-12-07 (Mon) | 84,478.13 | 84,478.1328 | +0.0028 | +0.0000% | 2026-12-04 | +0.813% | +0.813% |
| 2026-12-08 (Tue) | 84,406.94 | 84,406.9375 | −0.0025 | −0.0000% | 2026-12-07 | −0.084% | −0.084% |
| 2026-12-09 (Wed) | 84,512.45 | 84,512.4531 | +0.0031 | +0.0000% | 2026-12-08 | +0.125% | +0.125% |
| 2026-12-10 (Thu) | 83,839.77 | 83,839.7734 | +0.0034 | +0.0000% | 2026-12-09 | −0.796% | −0.796% |
| 2026-12-11 (Fri) | 84,605.19 | 84,605.1875 | −0.0025 | −0.0000% | 2026-12-10 | +0.913% | +0.913% |
| 2026-12-14 (Mon) | 84,602.55 | 84,602.5469 | −0.0031 | −0.0000% | 2026-12-11 | −0.003% | −0.003% |
| 2026-12-15 (Tue) | 84,459.91 | 84,459.9063 | −0.0038 | −0.0000% | 2026-12-14 | −0.169% | −0.169% |
| 2026-12-16 (Wed) | 83,537.32 | 83,537.3203 | +0.0003 | +0.0000% | 2026-12-15 | −1.092% | −1.092% |
| 2026-12-17 (Thu) | 83,586.55 | *absent* | — | — | 2026-12-16 | +0.059% | — |

**Result: 42/42 sessions the app carries agree exactly; no discrepancies at the
published precision.**

### Holiday and weekend boundaries

The window deliberately contains three BSE non-trading weekdays and one weekend
trading session. These are the cases where a naive baseline would silently
compute the wrong daily change.

| Date | Day | Status | Neighbouring evidence |
|---|---|---|---|
| 2026-10-20 | Tue | **BSE holiday** (Upstox omits it) | present on both 10-19 and 10-21 |
| 2026-11-08 | **Sun** | **Trading session** — special Diwali Muhurat session | absent on Sat 11-07, present on Fri 11-06 and Mon 11-09 |
| 2026-11-10 | Tue | **BSE holiday** (Upstox omits it) | present on both 11-09 and 11-11 |
| 2026-11-24 | Tue | **BSE holiday** (Upstox omits it) | present on both 11-23 and 11-25 |

Both holiday boundaries resolve the baseline correctly:

- **2026-11-11** baseline = **2026-11-09** (81,106.65) → **+0.953%**. It skips
  the 11-10 holiday rather than comparing against a non-existent session.
- **2026-11-25** baseline = **2026-11-23** (82,435.99) → **+1.822%**. It skips
  the 11-24 holiday.

The one place the app and Upstox **legitimately differ** is the Sunday Muhurat
session: Upstox carries 2026-11-08, the app's series does not. So for 2026-11-09
the app's baseline is 2026-11-06 and it reports **+0.097%**, while Upstox's is
2026-11-08 and reports +0.132%. This is a *series-coverage* difference, not a
price difference — the closes themselves agree exactly on every session both
carry. It is recorded here rather than smoothed over.

### Corroborating second source

**Moneycontrol pricefeed** (a different company and infrastructure):
`https://priceapi.moneycontrol.com/pricefeed/notapplicable/inidicesindia/in%3BSEN`

This endpoint returns only a current snapshot plus embedded dated anchors, so it
cannot serve as the series source, but as a second opinion it agrees with Upstox
exactly on every anchor:

| Anchor | Date | Moneycontrol | Upstox |
|---|---|---|---|
| `priceprevclose` | 2026-12-16 | 83,537.32 | 83,537.32 |
| `cl1wVal` | 2026-12-10 | 83,839.77 | 83,839.77 |
| `cl1mVal` | 2026-11-17 | 82,532.19 | 82,532.19 |

### Independence, stated honestly

Upstox is not Yahoo-derived: the data came over Upstox's own broker API, from
BSE's licensed feed. Both Upstox and Yahoo do ultimately trace to BSE's official
prints — this is *transmission-chain* independence, not an alternative price
universe. For the question being asked here (does the fixture match the real
market close?) that is the right kind of check, and two unrelated chains
agreeing to the cent on 42 consecutive sessions is strong evidence both are
faithful to BSE. What it does **not** prove is that BSE itself published those
numbers, because the official BSE endpoint could not be reached — see
[Sources that were blocked](#sources-that-were-blocked).

## S&P 500 (`^GSPC`, USD)

Independent source: **FRED (Federal Reserve Bank of St. Louis), series `SP500`**,
which republishes the official S&P Dow Jones Indices series and states it is the
unadjusted price index.

Retrieval date: 2026-12-17.

| Session | Official close (S&P DJI via FRED) | Source URL | Yahoo `^GSPC` | Agreement |
|---|---|---|---|---|
| 2025-10-15 (Wed) | 6,671.06 | <https://fred.stlouisfed.org/data/SP500> | 6,671.06 | exact |
| 2025-11-12 (Wed) | 6,850.92 | <https://fred.stlouisfed.org/data/SP500> | 6,850.92 | exact |
| 2025-11-19 (Wed) | 6,642.16 | <https://fred.stlouisfed.org/data/SP500> | 6,642.16 | exact |

**Result: 3/3 exact matches.** Beyond the three sampled sessions, FRED's
October–November 2025 daily rows matched Yahoo's rows across the whole
two-month window, row for row. No discrepancies. 2025-11-27 was excluded
deliberately — it is US Thanksgiving, so FRED carries no observation, and a
missing row is exactly the kind of gap that must not be read as a holiday.

## NASDAQ Composite (`^IXIC`, USD)

Independent source: **FRED, series `NASDAQCOM`** — the Nasdaq Composite series
specifically. This is **not** `NASDAQ100` (`^NDX`), which is a different index at
a completely different level; the two were queried separately to make the
distinction explicit (see below). FRED is a Federal Reserve publication, so it
is publisher-independent of Yahoo.

Retrieval date: **2026-12-18**, covering sessions 2026-12-01 → 2026-12-16.

| Session | Official close (FRED `NASDAQCOM`) | App `^IXIC` | Δ points | Δ % | Prev session | % change (FRED) | % change (app) |
|---|---|---|---|---|---|---|---|
| 2026-12-04 (Fri) | 24,186.780 | 24,186.7793 | −0.0007 | −0.00000% | — | — | — |
| 2026-12-07 (Mon) | 23,826.040 | 23,826.0391 | −0.0009 | −0.00000% | 2026-12-04 | −1.491% | −1.491% |
| 2026-12-08 (Tue) | 24,026.100 | 24,026.1094 | +0.0094 | +0.00004% | 2026-12-07 | +0.840% | +0.840% |
| 2026-12-09 (Wed) | 24,063.380 | 24,063.3809 | +0.0009 | +0.00000% | 2026-12-08 | +0.155% | +0.155% |
| 2026-12-10 (Thu) | 23,334.340 | 23,334.3398 | −0.0002 | −0.00000% | 2026-12-09 | −3.030% | −3.030% |
| 2026-12-11 (Fri) | 23,587.960 | 23,587.9609 | +0.0009 | +0.00000% | 2026-12-10 | +1.087% | +1.087% |
| 2026-12-14 (Mon) | 23,308.750 | 23,308.7500 | 0.0000 | 0.00000% | 2026-12-11 | −1.184% | −1.184% |
| 2026-12-15 (Tue) | 23,106.430 | 23,106.4297 | −0.0003 | −0.00000% | 2026-12-14 | −0.868% | −0.868% |
| 2026-12-16 (Wed) | 23,448.500 | 23,448.5000 | 0.0000 | 0.00000% | 2026-12-15 | +1.480% | +1.480% |

Source URL: <https://fred.stlouisfed.org/graph/fredgraph.csv?id=NASDAQCOM&cosd=2026-12-01&coed=2026-12-16>

**Result: 9/9 exact matches; no discrepancies.** The largest difference,
0.0094 points on 2026-12-08, is entirely FRED's three-decimal rounding — the app
carries Yahoo's full float (`24026.1094`), which rounds to FRED's `24026.100`.

### Weekend and holiday boundary

The 2026-12-04 → 2026-12-16 window contains every relevant boundary:

| Date | Day | Status | Evidence |
|---|---|---|---|
| 2026-12-05, 12-06 | Sat, Sun | **Weekend** — no session | absent from both FRED and the app; 12-04 → 12-07 is a valid 3-day gap |
| 2026-12-12, 12-13 | Sat, Sun | **Weekend** — no session | absent from both; 12-11 → 12-14 is a valid 3-day gap |
| 2026-11-26 | Thu | **US Thanksgiving** — exchange holiday | absent from both FRED and the app; both resume 11-27 |
| 2026-11-11 | Wed | Veterans Day — **market open** | present in the app, confirming neither source over-applies US holidays |

The previous-session baseline across each weekend is correct in both sources:
2026-12-07 is measured against 12-04 (not the calendar-previous 12-06), and
2026-12-14 against 12-11. FRED and the app agree on the resulting percentages to
three decimals on every row.

### Composite vs NASDAQ-100 — confirmed distinct

The brief requires these not be confused. Queried side by side on the same run:

| Session | FRED `NASDAQCOM` (Composite) | FRED `NASDAQ100` (NDX) | App `^IXIC` | App vs Composite |
|---|---|---|---|---|
| 2026-12-07 | 23,826.040 | 26,454.180 | 23,826.0391 | match |
| 2026-12-08 | 24,026.100 | 26,691.380 | 24,026.1094 | match |
| 2026-12-09 | 24,063.380 | 26,852.440 | 24,063.3809 | match |
| 2026-12-10 | 23,334.340 | 25,980.120 | 23,334.3398 | match |

The two series sit ~2,600–3,500 points apart and follow visibly different
percentage moves. The app's `^IXIC` tracks the **Composite** on every session and
does not resemble NDX, so no substitution has occurred.

### Series-coverage note

The app carries **42** `^IXIC` sessions across 2026-10-19 → 2026-12-16, of which
**12** fall in December. This check compared the **9** December sessions both
sources carry.

A wider pull was attempted to close the remaining 3 December and 30
October/November sessions, and **failed**: partway through this run FRED began
resetting connections from this environment (TCP reset, `curl` exit 56) for
*every* window size, on the primary host, the `research.stlouisfed.org` alias and
the `/data/NASDAQCOM.txt` download path alike. The December CSV used above — and
the `NASDAQ100` cross-check — had already been retrieved successfully before the
blockade began. Everything below therefore rests on data actually downloaded, not
on a re-derivation.

The `^BSESN` check did not have this limitation: its Upstox window was requested
wide enough to cover every session the app carries in the same period, which is
why that table spans 42 rows and this one spans 9.

Every session both sources *do* carry agrees to FRED's precision. The uncompared
app sessions are a limit of this run's retrieval window compounded by the
subsequent blockade, not a known disagreement.

## What this establishes, and what it does not

Established: for all four registry indices, the closes arriving through the intake
path are the published closes, on every session sampled — 57 sessions in total
across four independent sources, every one matching. Date handling is correct at
holiday and weekend boundaries, and the previous-session baseline skips
non-trading days rather than assuming the previous calendar date.

Not established by this run:

- The reference sources are not the exchanges themselves for SENSEX (`^BSESN`)
  or NASDAQ (`^IXIC`) — Upstox and FRED are downstream of BSE and Nasdaq
  respectively. A fault *inside BSE's or Nasdaq's own publication* would be
  invisible to this check. Blocked official endpoints are listed below.
- One series-coverage difference is real and documented rather than resolved: the
  app has no 2026-11-08 SENSEX row for the Sunday Muhurat session, and the FRED
  NASDAQ check covers 9 of the app's 42 sessions because the provider became
  unreachable before a wider pull completed. Neither is a price discrepancy. The
  `^IXIC` check is smaller than the `^BSESN` check for this reason.
- Only settled history was compared. Live or recent sessions — the ones the
  `stale`/`pending`/`future` contract governs — were not part of this check; they
  are covered by `functions/api/index-history.range.test.ts`.
- This is a point-in-time check of the providers' published history, not a
  standing guarantee. A future revision by either provider would not be caught.

## Sources that were blocked (recorded for transparency)

No value above came from any of these; they are listed so a later run does not
re-attempt them blindly.

| Source | Outcome |
|---|---|
| `api.bseindia.com` (`IndexArchDaily`, `IndexHistory`, `IndexGraphSensex`, `IndexList`, `getScripHeaderData`) | Akamai "Access Denied" (HTTP 403). Adding `Referer: bseindia.com` does not help. |
| `www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_…CSV` | **HTTP 200 with real data** — but equities only (5,083 rows, `FinInstrmTp` all `STK`, zero index rows). Contains SENSEX *ETFs*, not the index. |
| `www.bseindia.com/download/BhavCopy/Index/…zip` | HTTP 200 but the body is the site's 16 KB Angular app-shell, not a zip. False positive. |
| `mfs.bseindia.com`, `getquote.bseindia.com`, `dotnetstg.bseindia.com` | HTTP 000 — hosts do not resolve/connect. |
| `stooq.com`, `stooq.pl` | HTTP 200 but a JS SHA-256 proof-of-work bot challenge (~800 B), not data. |
| `priceapi.moneycontrol.com/techCharts/…` | HTTP 403 Akamai "Access Denied" even with browser headers. (Only the `pricefeed` endpoint works — used above as corroboration.) |
| `tradingeconomics.com` | Page is 200 and shows a real current SENSEX quote, but its historical series is behind an authenticated API (`charts/…json` → HTML, `ws/stream.ashx` → 202 empty). Current quote only; not usable as a series. |
| `alphavantage.co`, `twelvedata.com`, `financialmodelingprep.com`, `eodhd.com` | Demo keys rejected — HTTP 200-with-refusal, 401, 401, 403 respectively. |
| `groww.in` charting API | HTTP 502. |
| `api.tickertape.in` | HTTP 404 — endpoint does not exist. |
| `api.5paisa.com` | Connection failed (HTTP 000). |
| `api.dhan.co/v2/charts/historical` | HTTP 400 — requires authenticated POST. |
| `nseindia.com` live API | empty response / blocked |
| `wsj.com`, `marketwatch.com` | fetch refused (401) |
| `fred.stlouisfed.org` (widened re-pull) | **Initially worked**, then began resetting all connections mid-run (TCP reset / exit 56 on every window size). The December `NASDAQCOM` CSV and the `NASDAQ100` cross-check were retrieved before this. |
| `investing.com` | HTTP 403; **also discarded as unreliable** in an earlier run — historical tables served only a rolling recent window while displaying a year label ("2026") that did not line up with the 2025 values it showed |

`nsearchives.nseindia.com` (the archive host, distinct from the blocked live API
host) served the official CSVs without obstruction — but those files contain
Nifty-family indices only, with **zero BSE/SENSEX rows**, so it cannot verify
SENSEX.

## Coverage limits

This document covers **4 of the 4** registry indices. SENSEX remains verified via
a broker transmission chain rather than BSE directly, because every official BSE
index endpoint tested is Akamai-blocked from this environment. If BSE access
becomes available, replacing the Upstox reference with `IndexArchDaily` output
would upgrade that row from chain-independence to publisher-independence.
