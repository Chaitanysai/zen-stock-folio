# Design — Multi-Market Status Indicator

## 1. Separation from the existing NSE service
`src/lib/market/marketStatus.ts` stays the NSE source of truth and keeps its exported `MarketStatus` shape, labels (`LIVE` / `PRE-OPEN` / `MARKET CLOSED` / `STATUS UNAVAILABLE`), `getPriceRefreshIntervalMs` and special-session behaviour. `sessions.ts`, `useLivePrices`, `FnOTable`, `MarketIndexStrip`, `PortfolioCharts` and `Landing` are untouched in behaviour.

New pure module `src/lib/market/exchangeStatus.ts` owns the multi-exchange view. It builds NSE from the existing NSE calendar rules (including pre-open 09:00–09:15 IST and timed special sessions) and NYSE/NASDAQ from the U.S. calendar. NSE and US each have a dedicated evaluator; both emit the same `ExchangeStatus` shape.

## 2. Calendar data
- `src/lib/market/usHolidays.ts`
  - `US_HOLIDAY_CALENDAR: Record<number, { coverage: "verified"; holidays: Record<string,string>; earlyCloses: Record<string, { closeMinutes: number; name: string }> }>` for 2026 and 2027.
  - Helpers: `getUsCalendarCoverage(year)`, `getUsHolidayName(dateKey)`, `getUsEarlyClose(dateKey)`.
  - Keep `US_MARKET_HOLIDAYS` exported from `sessions.ts` as a derived view (year → sorted holiday date keys) so existing tests and callers remain valid.
  - 2026 early closes: 2026-11-27 (13:00 ET), 2026-12-24 (13:00 ET). 2027 early close: 2027-11-26 (13:00 ET).
- `src/lib/market/nseHolidays.ts`
  - Mark 2026 `verified` and encode the 20 official equity holidays from NSE's list.
  - Keep 2025 as-is (including the timed 2025-10-21 Muhurat special session).
  - Add optional `specialSessionNotes` map for announced-but-untimed special sessions (2026-11-08 "Muhurat trading scheduled; timings not yet notified"). An untimed session never opens a tradeable window.

## 3. Timezone and DST conversion
- `getZonedParts(date, timeZone)` uses `Intl.DateTimeFormat("en-GB", { timeZone, ... })` to obtain date key, weekday and minutes since midnight.
- `zonedWallClockToEpoch(dateKey, minutes, timeZone)` converts an exchange wall-clock moment to epoch ms without assuming a fixed offset:
  1. Guess `Date.UTC(y, m-1, d, 0, 0) + minutes * 60000`.
  2. Compute the zone offset at the guess by comparing the zone's rendered wall clock (as UTC) with the guess.
  3. Recompute the guess with that offset. Session times are 09:30/16:00 local, far from the 02:00 DST transition, so one correction is exact; a second pass guards the general case.
- IST wall-clock conversion keeps the existing fixed +05:30 arithmetic (India has no DST).
- Every status carries: exchange-local time/date, IST time/date, exchange timezone id, short zone label (`IST` / `ET`), local hours in exchange time, and the IST equivalent of next open/close.
- Verified expectations: 2026-03-09 (EDT) 09:30 ET = 13:30 UTC = 19:00 IST; 2026-11-02 (EST) 09:30 ET = 14:30 UTC = 20:00 IST. Across the Nov 1 DST end, the next-open timestamp for the weekend uses EST.

## 4. ExchangeStatus model
```ts
export type ExchangeId = "NSE" | "NYSE" | "NASDAQ";
export type ExchangePhase = "pre-market" | "open" | "after-hours" | "closed" | "weekend" | "holiday" | "unknown";
export interface ExchangeStatus {
  exchange: ExchangeId;
  name: string;                 // e.g. "New York Stock Exchange"
  timeZone: string;             // "Asia/Kolkata" | "America/New_York"
  zoneLabel: string;            // "IST" | "ET"
  localTime: string;            // "HH:mm" in exchange zone
  localDate: string;            // YYYY-MM-DD in exchange zone
  localWeekday: number;
  localMinutes: number;
  istTime: string;
  istDate: string;
  istMinutes: number;
  phase: ExchangePhase;
  isOpen: boolean;              // true only during the regular tradeable session
  label: string;                // "OPEN" | "PRE-OPEN" | "PRE-MARKET" | "AFTER-HOURS" | "CLOSED" | "STATUS UNAVAILABLE"
  description: string;
  regularHours: { openMinutes: number; closeMinutes: number }; // exchange-local minutes
  regularHoursLabel: string;    // "09:30–16:00 ET" (early-close day: "09:30–13:00 ET")
  extendedHoursLabel: string | null; // U.S.: "Pre-market 04:00–09:30 ET · After-hours 16:00–20:00 ET"
  nextChangeAt: number | null;  // next status boundary (epoch ms)
  nextOpenAt: number | null;    // next regular-session open (epoch ms), when known
  nextCloseAt: number | null;   // current/next regular close while open (epoch ms)
  istOpenTime: string | null;   // "HH:mm" IST of next open
  istOpenDayLabel: string | null; // "Today" | "Tomorrow" | "Mon 16 Dec" style
  istCloseTime: string | null;  // "HH:mm" IST of current/next close (when open)
  holidayName: string | null;
  earlyClose: { closeMinutes: number; name: string } | null;
  specialSessionName: string | null;
  specialSessionNote: string | null;
  calendarCoverage: CalendarCoverage;
  holidayDataStale: boolean;
  calendarYear: number;
}
```

### Phase rules
- **NSE** (Asia/Kolkata): business day 09:00–09:15 = `pre-market` (label `PRE-OPEN`), 09:15–15:30 = `open`, otherwise closed/weekend/holiday/unknown as in `marketStatus.ts`; timed special sessions override closed days.
- **NYSE / NASDAQ** (America/New_York):
  - Unknown year → `unknown`, `STATUS UNAVAILABLE`, never open.
  - Weekend → `weekend`, closed. Holiday → `holiday`, closed.
  - Trading day: 04:00–09:30 ET = `pre-market` (label `PRE-MARKET`, extended hours, `isOpen=false`); 09:30–16:00 ET (or 13:00 ET on an early-close day) = `open`; 16:00–20:00 ET = `after-hours` (label `AFTER-HOURS`, extended hours, `isOpen=false`); otherwise `closed`.
  - On early-close days, after 13:00 ET the regular session is closed; after-hours is shown 13:00–17:00 ET with the early-close note so the shortened session is never mistaken for a normal day. Before 04:00 ET → closed with next open at 09:30 ET.
- **Next open**: scan forward up to 14 calendar days from the exchange-local date, skipping weekends and configured holidays; for NSE also use timed special sessions. If the calendar for the target year is missing, return `null` and fail closed.
- **Next change**: while open/pre-market/after-hours → the current phase end boundary; while closed before a session → next open; on weekend/holiday/unknown → next local midnight (the timer's 15 s safety recheck handles rollover and the next scan). `nextChangeAt` remains a valid epoch for the shared timer.
- **IST display**: times next to open/close are computed from epoch via `getIstParts`, not by adding a fixed number of hours.

## 5. Single timer, no API calls
`src/hooks/useMarketStatus.ts` keeps one module-level `setTimeout`. The scheduler computes `getAllExchangeStatuses()` (and the existing NSE `getMarketStatus()`, which equals the NSE status projection) on each tick. `nextChangeAt` for scheduling is the minimum across markets. `useMarketStatus()` keeps its current equality check and return value; `useMarketStatuses()` returns `{ NSE, NYSE, NASDAQ }` (stable object, updated only when any market's visible fields change). Two subscribers still produce one timer; unmounting the last subscriber clears it. No `fetch` is added anywhere.

Countdown seconds are a presentation-only `setInterval(1000)` inside the open popover (cleared on close/unmount), never a second status scheduler and never an API call.

## 6. UI
- New `src/components/dashboard/MarketStatusIndicator.tsx` rendered in `Shell.tsx` `TopBar` in place of the static `.zf-market` element. The `market` prop on `TopBar` is removed; `Index.tsx` still calls `useMarketStatus()` for its existing price clock/tooltip.
- Trigger: a `<button>` with `aria-haspopup="dialog"`, `aria-expanded`, and an `aria-label` such as "Market status: NSE live, NYSE and NASDAQ closed. Open details." It opens a Radix `Popover` (existing `components/ui/popover.tsx`).
  - Desktop (≥769px): two inline segments with one hairline divider — NSE segment (dot, NSE, label, IST clock as today) and U.S. segment (dot, "NYSE · NASDAQ", label). Typography uses existing `--type-label`/`--type-support`/`--ff-mono`; colors use `--profit` (open), `--muted-foreground` (closed), `--warning` (extended hours), `--destructive` (unavailable).
  - ≤768px: compact combined trigger; the desktop time is hidden as today. ≤480px: two tight stacked columns (NSE + U.S.) in the same footprint language as the current stacked NSE pill, preserving 44px hit targets for menu, refresh, search, notifications and AssistZF, with no horizontal overflow at 360 or 390.
  - 769–1024px: the U.S. segment shortens to "US" + label; both remain legible without pushing controls.
- Popover panel (`.zf-mkt-panel`): header "Market status", three rows (NSE, NYSE, NASDAQ), each showing exchange code + name, status pill/dot, local hours, exchange-local clock/date, IST equivalent, next open/close with IST time and (while open) a live countdown, and holiday / early-close / special-session / coverage notes when present. Footer: "Derived from the clock and checked-in exchange calendars. Extended hours are indicative." Width min(380px, 100vw − 16px), max-height capped to the viewport with internal scroll. Uses token colors only; works in light/dark and every accent palette.
- CSS appended in `src/styles/dashboard.css` scoped under `.zf-mkt-*`, without changing existing brokerage-refinement rules. Existing `.zf-market` rules remain for compatibility but are no longer used by the toolbar once replaced.

## 7. Testing & QA
- `exchangeStatus.test.ts`: NSE parity, U.S. pre-market/open/after-hours/closed boundaries, weekends, holidays, early closes, unknown year, next open skipping weekends/holidays, DST summer/winter conversions and IST labels, Muhurat note.
- `useMarketStatus.test.tsx`: existing tests stay green; add single-timer sharing across `useMarketStatus` + `useMarketStatuses`, U.S. open transition without reload, timer cleanup.
- `MarketStatusIndicator.test.tsx`: trigger aria summary, popover content for all three exchanges, holiday and early-close notes, keyboard open/close, countdown render.
- Update mocks only where `useMarketStatus` module is mocked (`Index.test.tsx`); other mocks remain valid.
- `ledger-qa.local/market-qa.mjs`: fixed-clock Playwright runs at 1440/768/390/360 × light/dark × blue + alternate palette, scenarios: mixed NSE open/US closed, U.S. open/NSE closed, weekend, U.S. holiday, NSE holiday, DST summer (19:00 IST open) and winter (20:00 IST open), early close; popover open captures; asserts no horizontal overflow, no clipped toolbar controls, touch targets ≥44px on mobile, and zero runtime errors. Baseline `--before` screenshots are captured from the unmodified toolbar before implementation; `--after` from the implemented UI.
