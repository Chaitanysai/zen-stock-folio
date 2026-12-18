# Spec Delta

## Purpose

Presents a monthly, at-a-glance view of which sessions a benchmark index
closed up or down, with the detail needed to explain any single day, laid out so
it reads as a native part of the ZenFolio dashboard.

## ADDED Requirements

### Requirement: Dashboard placement

The feature SHALL be reachable as its own section of the authenticated
dashboard, grouped with the existing analytical views and following the
dashboard's established navigation and panel conventions.

It SHALL be unavailable to signed-out visitors.

#### Scenario: Signed-in navigation

- **WHEN** an authenticated user opens the dashboard
- **THEN** a Market Calendar entry is present in the analytics navigation group and selects the calendar view

#### Scenario: Direct URL loading

- **WHEN** an authenticated user opens the calendar's own URL (`/dashboard/market-calendar`) directly
- **THEN** the dashboard renders the Market Calendar for the section named in the URL, with the rail entry marked as the current page

#### Scenario: Existing Trade Analytics is preserved

- **WHEN** the calendar section is added to the navigation
- **THEN** the existing Analytics entry and its `/dashboard/performance` route continue to render Trade Analytics unchanged

#### Scenario: Signed-out access

- **WHEN** an unauthenticated visitor attempts to reach the calendar
- **THEN** access is refused by the existing authentication boundary and no index data is requested

### Requirement: Index selection

The system SHALL provide a selector offering NIFTY 50, BSE SENSEX, S&P 500 and
NASDAQ Composite.

Changing the selection SHALL update the calendar's data, currency, number
formatting and exchange-calendar behaviour to that index.

#### Scenario: Switching index

- **WHEN** the user selects a different index
- **THEN** the calendar reloads for that index and the displayed currency and number formatting match it

#### Scenario: Selection persists during navigation

- **WHEN** the user changes month after selecting an index
- **THEN** the month navigation stays on the currently selected index

#### Scenario: Initial selection

- **WHEN** the calendar is first opened
- **THEN** one supported index is selected by default and its data is loaded without further user action

### Requirement: Monthly calendar layout

The calendar SHALL render a single month as a grid with a month-and-year
heading, weekday headings ordered Monday to Sunday, and date cells positioned
so that each date appears under its correct weekday.

The grid SHALL contain only cells for the displayed month, with the leading
and trailing positions of the first and last weeks left empty rather than
showing adjacent months' dates.

#### Scenario: Correct weekday alignment

- **WHEN** a month's first day falls on any weekday
- **THEN** that date appears in the column matching its weekday and every subsequent date advances one column

#### Scenario: Month lengths

- **WHEN** a 28, 29, 30 or 31 day month is displayed
- **THEN** exactly that many date cells are rendered and no date from another month appears

#### Scenario: Leap year February

- **WHEN** February of a leap year is displayed
- **THEN** the 29th is rendered, and in a non-leap year it is not

### Requirement: Month navigation

The system SHALL provide previous-month and next-month navigation together with
a control returning directly to the current month.

#### Scenario: Previous month

- **WHEN** the user activates previous-month navigation
- **THEN** the calendar displays the immediately preceding month with its data

#### Scenario: Next month

- **WHEN** the user activates next-month navigation
- **THEN** the calendar displays the immediately following month with its data

#### Scenario: Current month shortcut

- **WHEN** the user activates the current-month control from any other month
- **THEN** the calendar returns to the month containing today

#### Scenario: Year boundary

- **WHEN** navigation crosses from December to January or January to December
- **THEN** the displayed year advances or recedes correctly

### Requirement: Cell states

Each date cell SHALL be rendered in one of a defined set of states: a positive
trading session, a negative trading session, an unchanged trading session, a
weekend, an exchange holiday, an unavailable trading day, and a pending current
session.

Weekend, holiday and unavailable states SHALL be visually distinguishable from
each other and from the three performance states.

#### Scenario: Trading session cell

- **WHEN** a date is a trading day with an available closing value
- **THEN** its cell shows the date number, its daily percentage change, and a performance colour

#### Scenario: Weekend cell

- **WHEN** a date falls on a Saturday or Sunday
- **THEN** its cell is rendered in the weekend state and carries no percentage

#### Scenario: Holiday cell

- **WHEN** a date is an exchange holiday
- **THEN** its cell is rendered in the holiday state, visually distinct from both weekend and unavailable, and its holiday name is available to the user

#### Scenario: Unavailable trading day

- **WHEN** a date is a trading day whose closing value could not be obtained
- **THEN** its cell is rendered in the unavailable state and shows no percentage

#### Scenario: Unchanged session cell

- **WHEN** a trading session's closing value equals its baseline
- **THEN** its cell is rendered in the neutral state, distinct from both positive and negative

### Requirement: Heat intensity is proportional and scale-bounded

A trading cell's colour intensity SHALL increase with the magnitude of its
daily percentage change, on a consistent scale, so that larger moves read as
stronger.

The scale SHALL be bounded so that a single extreme session cannot compress all
other sessions into indistinguishably faint cells. The chosen scale SHALL be
consistent and documented.

#### Scenario: Larger move reads stronger

- **WHEN** two positive sessions of different magnitude are displayed
- **THEN** the larger move's cell is more strongly coloured than the smaller one

#### Scenario: One extreme session does not dominate

- **WHEN** a month contains one outsized move and many small ones
- **THEN** smaller moves remain visually distinguishable from neutral

#### Scenario: Opposite directions never share a hue

- **WHEN** a positive and a negative session of equal magnitude are displayed
- **THEN** their cells use opposing hues and are not confusable

### Requirement: Legend

The calendar SHALL include a legend explaining the positive, negative and
neutral colour scale together with the weekend, holiday and unavailable states.

#### Scenario: Legend present

- **WHEN** the calendar is displayed
- **THEN** a legend identifying every state used by the grid is visible

#### Scenario: Legend matches rendering

- **WHEN** the legend's swatches are compared with the cells
- **THEN** each swatch corresponds to the state it names

### Requirement: Month summary statistics

The calendar view SHALL display, for the displayed month, the positive,
negative and unchanged session counts, the best and worst performing sessions,
and the month's total index movement.

The total movement SHALL be presented in a way that distinguishes it from the
sum of daily percentage changes. When the underlying data is incomplete, the
summary SHALL be marked as partial.

#### Scenario: Summary accompanies the calendar

- **WHEN** a month is displayed with at least one classified session
- **THEN** its counts, best and worst sessions, and compounded movement are shown

#### Scenario: Partial data flagged

- **WHEN** the displayed month is incomplete
- **THEN** the summary is visibly marked as partial or in progress

#### Scenario: No classifiable sessions

- **WHEN** a month has no classifiable sessions at all
- **THEN** the summary presents an empty state instead of zeros that imply real results

### Requirement: Session detail

Selecting a trading session SHALL reveal a detail view for that date showing the
full date, the selected index, the previous trading session's date and closing
value, the selected session's closing value, the absolute point change, the
percentage change and the classification.

The detail view SHALL close without losing the user's month and index context.

#### Scenario: Opening a session's detail

- **WHEN** the user selects a trading session cell
- **THEN** a detail view appears containing that session's date, index, baseline date and value, closing value, point change, percentage change and classification

#### Scenario: Detail uses the correct number formatting

- **WHEN** an Indian index's session detail is shown
- **THEN** its values use Indian digit grouping, and a US index's values use US digit grouping

#### Scenario: Unavailable session cannot mislead

- **WHEN** the user selects a cell whose change is unavailable, or a non-trading cell
- **THEN** the detail view states that no result is available rather than showing a computed change

#### Scenario: Selected session is highlighted

- **WHEN** a session's detail is open
- **THEN** its cell is visually distinguished from its unselected neighbours

#### Scenario: Closing the detail

- **WHEN** the user dismisses the detail view
- **THEN** the calendar still shows the same index and month it showed before

### Requirement: Responsive layout

The calendar SHALL be usable without horizontal overflow at mobile, tablet and
desktop widths, keeping date numbers and percentages legible.

On mobile the summary SHALL adopt a compact arrangement and the session detail
SHALL be presented as a bottom sheet or equivalent touch-appropriate surface,
consistent with the dashboard's existing overlay patterns.

#### Scenario: Mobile width

- **WHEN** the calendar is viewed at a narrow mobile viewport
- **THEN** the grid fits without horizontal scrolling and date numbers and percentages remain readable

#### Scenario: Mobile session detail

- **WHEN** the user selects a session at a mobile viewport
- **THEN** the detail appears as a bottom sheet or equivalent surface rather than a desktop-style popover

#### Scenario: Desktop layout

- **WHEN** the calendar is viewed at a wide desktop viewport
- **THEN** the grid and the month summary use the available width without a cramped or oversized layout

### Requirement: Loading, empty and unavailable states

The calendar SHALL present distinct states for a month still loading, a month
with no available sessions, an index whose history cannot be retrieved, and a
stale-data condition.

#### Scenario: Loading a month

- **WHEN** a month's data is being fetched
- **THEN** the calendar shows a loading state rather than empty cells that could read as holidays

#### Scenario: History unavailable for an index

- **WHEN** an index's history cannot be retrieved at all
- **THEN** the calendar states that the data is unavailable and does not render cells as if every date were a non-trading day

#### Scenario: Stale data

- **WHEN** the displayed month's data is served from cache after a provider failure
- **THEN** the calendar indicates the data is not current and shows when it was obtained

### Requirement: Theme and accessibility

The calendar SHALL render correctly in both the dashboard's light and dark
themes, and SHALL meet accessible contrast for text and for state indication.

State SHALL NOT be conveyed by colour alone.

#### Scenario: Dark theme

- **WHEN** the dashboard is in its dark theme
- **THEN** the calendar's text, cells and legend meet contrast requirements against their surfaces

#### Scenario: Light theme

- **WHEN** the dashboard is in its light theme
- **THEN** the calendar remains legible and the positive and negative treatments stay distinguishable

#### Scenario: Non-colour cues

- **WHEN** a user who cannot distinguish the positive and negative hues inspects a cell
- **THEN** the signed percentage value and the available text labels convey the same information as the colour

#### Scenario: Keyboard and assistive technology

- **WHEN** a session cell is reached by keyboard
- **THEN** it can be focused and activated, and it exposes a label naming its date, state and change to assistive technology

### Requirement: Visual consistency with the dashboard

The calendar SHALL use the dashboard's existing design tokens, typography,
spacing and component conventions, and SHALL adopt the dashboard's established
theme behaviour.

It SHALL NOT introduce a separate visual language, and SHALL avoid decorative
gradients, glassmorphism, heavy shadows and oversized cells.

#### Scenario: Token usage

- **WHEN** the calendar's colours, surfaces and borders are inspected
- **THEN** they are drawn from the dashboard's shared design tokens rather than hard-coded one-off values

#### Scenario: No separate design language

- **WHEN** the calendar is viewed alongside the dashboard's other panels
- **THEN** its card, header, control and spacing patterns match them
