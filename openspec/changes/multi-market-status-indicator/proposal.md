# Multi-Market Status Indicator (NSE, NYSE, NASDAQ)

## Why
The dashboard toolbar currently shows only NSE session status. Users who also hold or track U.S. listings cannot see at a glance whether NYSE or NASDAQ is open, when the next session starts in IST, or whether a U.S. holiday or early close is in effect. The existing U.S. holiday list in `src/lib/market/sessions.ts` has dates only (no names, no early closes, no display metadata) and is not surfaced in the UI.

## What Changes
- Add a checked-in, year-versioned U.S. exchange calendar (`src/lib/market/usHolidays.ts`) covering NYSE and NASDAQ full-day holidays and early closes for 2026–2027, sourced from the official NYSE and Nasdaq holiday pages. Uncovered years fail closed as `STATUS UNAVAILABLE`.
- Bring the NSE 2026 calendar in `src/lib/market/nseHolidays.ts` up to date from NSE's official holiday API/page, including the 2026-11-08 Diwali Laxmi Pujan note (Muhurat trading timings not yet notified).
- Add a pure multi-market status engine (`src/lib/market/exchangeStatus.ts`) that derives NSE, NYSE and NASDAQ status from the clock plus calendars only: regular open/close, NSE pre-open, U.S. pre-market and after-hours (clearly labelled extended hours), weekends, holidays, early closes, special sessions, and next open/close timestamps.
- Resolve exchange wall clocks with `Intl` in `Asia/Kolkata` and `America/New_York`; convert U.S. local session boundaries to epoch using the DST offset in effect on that date, so IST equivalents automatically shift between EDT (09:30 ET = 19:00 IST) and EST (09:30 ET = 20:00 IST).
- Extend the existing single shared market-status timer in `src/hooks/useMarketStatus.ts` with `useMarketStatuses()`; one module-level scheduler serves both the existing `useMarketStatus()` and the new multi-market subscription, scheduled to the earliest boundary across all markets. No additional API requests.
- Update `sessions.ts` to consume the same U.S. calendar module (including early closes) so browser and Worker cache policy agree. Keep the existing exported names and `MarketStatus` shape for all current consumers.
- Replace the static NSE badge in `TopBar` with a responsive `MarketStatusIndicator` button + popover: desktop shows NSE and a U.S. (NYSE / NASDAQ) summary; mobile shows a compact combined indicator that preserves all toolbar controls; the popover lists NSE, NYSE and NASDAQ with status, local hours, exchange-local time, IST time, next open/close with countdown, and holiday/early-close/special-session notes.
- Add unit, hook and component tests, plus a Playwright QA harness capturing before/after screenshots at 1440, 768, 390 and 360 across light/dark, BLUE + alternate palettes, open/closed/weekend/holiday/early-close/DST scenarios.

## Data Sources
- NSE holidays: https://www.nseindia.com/resources/exchange-communication-holidays and its JSON `/api/holiday-master?type=trading` (2026 equity list, 20 entries; Muhurat trading on 2026-11-08 announced with timings pending).
- U.S. holidays and early closes: https://www.nyse.com/trade/hours-calendars and https://www.nasdaq.com/market-activity/stock-market-holiday-schedule (2026–2027). NYSE and NASDAQ schedules are identical for the covered years.
- No runtime network call is added. Calendars are hand-maintained checked-in configuration updated annually; an uncovered year renders `STATUS UNAVAILABLE`.

## Non-Goals
- No changes to broker APIs, auth, portfolio calculations, price providers, price-polling cadence, or AssistZF.
- Price refresh intervals continue to follow NSE `market.isOpen`; U.S. market status does not trigger quotes or API calls.
- No server-side calendar fetch or external market-status API.

## Impact
Adds exchange calendar/status modules, one hook extension, one toolbar component and scoped CSS, with tests. Existing NSE indicator behaviour, labels and `MarketStatus` fields remain intact; existing test mocks keep working. The 2026 NSE coverage label moves from `provisional` to `verified` because the official list is now encoded.
