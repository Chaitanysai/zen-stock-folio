# Financial presentation audit | dbeba1a

Code and isolated synthetic observations only. No provider, ledger or calculation changes. Paths below start at src. See UX_ISSUE_REGISTER for screenshots and gates.

## 007 and 031 | Carry the unit through every view

data/sampleData.ts:18-20 and lib/portfolio/valuation.ts:189-206 support NSE/INR and US/USD. No third currency path verified. Index (pages/Index.tsx):476-479 overlays live quotes on native positions. Index:570,588 passes active rows to portfolioTotals (valuation:268-321). The latter tracks missing rates and marks, with separate FX attribution dependent on cost FX. toInrStocks at 354 omits USD without a rate. Index:655-668 warns about incomplete INR views. The dense hero and sectors show exclusion warnings.

Current holdings at Index:1110-1143 instead iterate the first five active native rows, prefixing INR even in accessible labels and absolute gains. Preserve native units and identify currency in speech. Test a USD row with the same ticker as an NSE row, with and without FX. The first synthetic US position had a spoken average of INR 12,345 and last price INR 12,500. The missing-price branch separately announces unavailability.

Separately Index:1416 supplies live directly to components/PortfolioCharts.tsx:258-270. P&L uses native differences and a rupee axis. Allocation normalizes raw cost across units (data/sampleData:129-130, PortfolioCharts:446-447). The dense chart includes US rows even when the INR summary excludes them. Block combined display pending a decision on currency partitions versus converted INR, rate date and partial totals. Require rate timestamp, exclusions and consistent legend/tooltip/axis. Never total unlike units. Test known-rate parity with valuation, missing/stale FX and unpriced coverage. Closed P&L also uses marks here, so verify intended realised basis separately.

## 015 | Quote provenance

- lib/market-data/upstox.ts:119 rejects null/nonpositive prices. types.ts:57 permits null. hooks/useLivePrices.ts:82-84 omits null quotes and Index:476 retains snapshot CMP when refresh lacks a price. hooks/usePortfolioSync.ts:39-61 serializes snapshots. lib/portfolio/syncPlan.ts:194-201,293 assigns zero to new positions and preserves finite prior CMP, manual.ts:36-38 defaults to entry. A stored positive mark alone cannot establish freshness. Zero is used as an unknown CMP in fixtures. Index:1111 guards visible holdings.
- Watchlist is a distinct input path. lib/portfolio/watchlist.ts:60,102 validates positive draft CMP but maps absent RSI to 0. components/WatchlistTable.tsx:87 loses an edit to genuine zero via truthiness. Lines 202-208 and Index:1174-1193 render raw or default zero. ZFDELTA displays INR 0, RSI 0.0 and a stop warning despite missing input. Preserve explicit RSI 0 within 0-100. Legacy zeros need a provenance policy. Never infer a trading signal from an unknown mark.
- components/FnOTable.tsx:529-565 fetches /api/fno-prices and applies returned LTP. Line 701 falls back to exit or entry. Index:1272 uses entry when absent. Dense open FUT has no LTP but displays entry and flat P&L. Distinguish recorded fills, estimates and quotes. Do not decide validity of a zero derivative premium without instrument rules.

Proposed display state | Rendering | Test
---|---|---
Loading | Stable placeholder and busy label | Slow first response, no zero flash
Missing or rejected | Dash, reason and unavailable dependent result | Null, sentinel, failed provider and retry
Stale | Last known value with as-of and stale text per lib/market-data/freshness.ts:112 | Freeze time on both sides of market threshold
Valid | Native value with source and timestamp | Preserve true flat return, RSI zero and signed movement
Partial | Label priced count, denominator and excluded currency | One missing row, all unavailable and FX recovery

## 012 and 028 | Denominators

Sample active costs INR 1,000 each and sold cost INR 160. Dashboard groups active INR cost only. Both active rows fall into Other. Index:118-145 rounds full-circle SVG endpoints together. Draw a full ring for one positive sector, show an explicit empty state at zero cost instead of the fallback denominator 1, and group the tail beyond five. Empty fixture bypasses widget at 1065. Dense four-sector ring is visible. Test percentage sum, zero basis, one, four and six sectors with accessible equivalents.

Charts maps all stocks despite its separate activeStocks variable. Sold ZFGAMMA gets 160/2160 = 7.41%. Inclusion verified. Decide between current active cost, current market exposure and historical capital deployed before changing the filter. A historical metric needs explicit period and re-entry rules. Test sold-only, partial exits, re-entry and reconciliation to the approved denominator.

## 008 | Count semantics

Index:1386 counts live.length, 1409 renders trades. Sample 3 vs 0 is reproducible. Bind badge to the table selector after confirming strategies versus executions, scope and filters. Test independent changes to holdings, strategies, search and F&O.

## 021 and 029 | Magnitude and precision

Executed the line 397 tick expression in Node. Inputs -499, -1, 0, 1, 499, 500, 999 yield INR -0k, -0k, 0k, 0k, 0k, 1k, 1k. A fixed divisor and integer rounding erase magnitude. Use one scale per axis chosen from range and step. Keep distinct ticks, promote suffix only at thresholds and increase precision when labels collide.

- INR examples: -499, 0, 499, 1K at 1000, 1L at 100000, 1Cr at 10000000. USD uses en-US grouping and K/M/B. Include currency in axis title or labels. Reject unsupported units. Strip negative zero only for actual zero. For 0.0004 show significant digits or a signed bound and exact tooltip.
- Index:1136-1143 rounds absolute gains to whole rupees, 1295 fixes premiums to two decimals and WatchlistTable:202 emits raw values. Use currency minor units for ordinary cash detail, instrument tick precision for prices, compact summaries with exact drill-down, one or two decimals for percentages and source precision for quantities. Never round before aggregation. Test both signs across thresholds, fractional holdings, zero cost, tooltip consistency and screen-reader text.

## Test boundary

Reviewed lib/portfolio/valuation.test.ts:381-429 (unknown prices, FX and aggregate conversion), lib/portfolio/watchlist.test.ts and lib/dashboard/presentation.test.ts in the baseline scope. components/PortfolioCharts.test.tsx:89-149 covers selector, market and deletion behavior and was outside the filtered run. Passing domain tests cannot certify the UI contracts above. Add selector unit tests, rendered assertions and isolated visual comparisons before merging any fix.

## ZF-005.1 | 19 Dec 2026 | proposed release gates

Canonical 020 and 031 block release under the proposed policy. Unknown CMP must never generate a trading instruction. No combined currency metric without a verified conversion or separate currency partitions. 007 must also pass native-unit visual and speech tests. No policy approval or change to valuation implied.

Source verification at 74385fa: src/data/sampleData.ts:176-180 compares CMP directly to stop before testing entry and target. src/components/WatchlistTable.tsx:178,218 renders the result. Synthetic zero < 80 explains the false status. This is a badge finding only. No evidence of provider execution or notification delivery. Test a stored sentinel independently of new-draft validation. 021 also covers the Live unrealized label at PortfolioCharts:369-371 versus all rows at 258. Keep this separate from 028's allocation denominator.

Input state | Required presentation and invariant
---|---
Valid | Use verified instrument, unit, source and available timestamp. Apply the metric's domain before deriving signals.
Genuine zero | Preserve valid RSI 0 and flat P&L. A zero sentinel is unavailable. Confirm zero premium rules per instrument.
Missing | Show unavailable, suppress dependent targets, stops, entry signals and returns. No substitute entry mark.
Stale | Show last verified value with actual as-of and stale label only when supported. Otherwise show freshness unknown. Withhold actionable signals pending policy.
Loading | Preserve layout and busy text without flashing zeros or reclassifying a prior quote as live.
Partial valuation | Identify included count, excluded positions and reasons. Show a scoped subtotal only with a meaningful denominator.
Missing FX | Keep native rows. Separate totals by currency or exclude with explicit coverage. No assumed parity or fabricated timestamp.
Recorded fills | Label execution amount, date, quantity and currency. Never use fills as current LTP.
Estimate | Identify method, inputs and uncertainty. Keep apart from observed values and suppress trading triggers.

For 025 distinguish empty holdings from a priced unchanged account. A zero cost denominator has no return percentage. Preserve history for closed-only accounts. Validate 008 against strategies independently of equity positions. Verify 012 at one sector and 029 at small values in both themes. The earlier ZF-005 mapping is preserved in UX_ISSUE_ID_CROSSWALK.md.
