## ADDED Requirements

### Requirement: Clock-and-Calendar Multi-Market Status
The dashboard SHALL derive NSE, NYSE and NASDAQ session status from the current clock and checked-in exchange calendars only, never from price API responses, and SHALL show regular-session open state separately from extended-hours phases.

#### Scenario: Mixed sessions on a trading day
- **WHEN** the clock is inside NSE regular hours (09:15–15:30 IST) while the U.S. market is before its 09:30 ET regular open
- **THEN** NSE reports `LIVE` and NYSE/NASDAQ report closed (or pre-market between 04:00 and 09:30 ET) with the next U.S. open time

#### Scenario: U.S. regular session
- **WHEN** the clock is 10:00 ET on a NYSE/NASDAQ trading day
- **THEN** NYSE and NASDAQ report open and NSE reports closed (after 15:30 IST)

#### Scenario: Extended hours are not regular open
- **WHEN** the clock is 05:00 ET or 17:00 ET on a U.S. trading day
- **THEN** NYSE/NASDAQ show pre-market or after-hours respectively, with `isOpen` false

#### Scenario: Weekend and exchange holidays
- **WHEN** the clock falls on a Saturday/Sunday or a configured exchange holiday such as 2026-11-26 (Thanksgiving) or 2026-01-26 (NSE Republic Day)
- **THEN** the affected exchange reports a closed weekend/holiday status naming the holiday and never reports open during regular hours

#### Scenario: U.S. early close
- **WHEN** the clock is between 13:00 ET and 16:00 ET on 2026-11-27 or 2026-12-24
- **THEN** NYSE/NASDAQ are no longer in the regular open session and display the early-close note

### Requirement: DST-Aware IST Conversions
U.S. exchange local times SHALL be resolved in `America/New_York` and converted to IST using the DST offset in effect on that date, and Indian times SHALL be resolved in `Asia/Kolkata`.

#### Scenario: Summer and winter open times in IST
- **WHEN** the next U.S. regular open is 09:30 ET on a summer date (EDT) versus a winter date (EST)
- **THEN** the IST equivalent is 19:00 IST in summer and 20:00 IST in winter, computed from the epoch boundary rather than a fixed offset

#### Scenario: Next open across the DST change
- **WHEN** the clock is after Friday's U.S. close on 2026-10-30 and the next open is Monday 2026-11-02 after DST ends
- **THEN** the next-open timestamp is 14:30 UTC (09:30 EST, 20:00 IST)

### Requirement: Fail-Closed Calendar Coverage
Exchanges without a configured calendar for the relevant year SHALL display `STATUS UNAVAILABLE` and SHALL NOT report open; provisional calendars SHALL be flagged.

#### Scenario: Uncovered year
- **WHEN** the clock is in a year with no configured U.S. calendar (e.g. 2028)
- **THEN** NYSE and NASDAQ report `STATUS UNAVAILABLE` and `isOpen` false, while NSE status is computed independently

### Requirement: Shared Timer Without Extra API Requests
All market-status subscriptions SHALL share the existing single module-level timer in `useMarketStatus`, re-evaluating at the earliest market boundary and every 15 seconds, and SHALL NOT issue network requests.

#### Scenario: U.S. open transition without reload
- **WHEN** a subscribed component is mounted at 09:29:30 ET on a U.S. trading day and time advances past 09:30 ET
- **THEN** NYSE/NASDAQ transition to open without a page reload or fetch, and unmounting the last subscriber clears the timer

### Requirement: Responsive Toolbar Indicator and Detail Panel
The workspace top bar SHALL show NSE status and U.S. (NYSE/NASDAQ) status on desktop and mobile without overflowing or displacing search, refresh, notifications, theme or AssistZF controls, and selecting the indicator SHALL open a panel listing NSE, NYSE and NASDAQ.

#### Scenario: Desktop toolbar
- **WHEN** a signed-in user views the dashboard at 1440px or 768px in light or dark theme and any accent palette
- **THEN** the toolbar shows NSE and NYSE/NASDAQ status with consistent typography and token status colors, with no horizontal overflow

#### Scenario: Mobile compact indicator
- **WHEN** the dashboard is viewed at 390px or 360px
- **THEN** a compact combined indicator shows both NSE and U.S. status while search, refresh, notifications and AssistZF remain visible with at least 44px touch targets and zero toolbar overflow

#### Scenario: Detail panel content
- **WHEN** the user activates the market indicator
- **THEN** an accessible popover lists NSE, NYSE and NASDAQ with status, exchange-local hours and time, IST equivalent, next open/close with countdown, and holiday, early-close or special-session notes when applicable, and closes with Escape or focus return
