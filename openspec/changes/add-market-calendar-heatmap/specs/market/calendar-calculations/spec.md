# Spec Delta

## Purpose

Defines how a session's performance and a month's overall performance are
computed from official daily closing values, independently of how they are
rendered, so the maths can be verified in isolation.

## ADDED Requirements

### Requirement: Daily change calculation

The system SHALL compute a session's daily change as the percentage movement
of its closing value relative to the closing value of the immediately preceding
actual trading session, using the formula
`((close − previousClose) / previousClose) × 100`.

The system SHALL also compute the absolute point difference
`close − previousClose`.

#### Scenario: Positive session

- **WHEN** a session closes at 101 and the preceding trading session closed at 100
- **THEN** the daily change is `+1.00%` and the point difference is `+1`

#### Scenario: Negative session

- **WHEN** a session closes at 99 and the preceding trading session closed at 100
- **THEN** the daily change is `−1.00%` and the point difference is `−1`

#### Scenario: Unchanged session

- **WHEN** a session closes at exactly the same value as the preceding trading session
- **THEN** the daily change is `0.00%`, the point difference is `0`, and the session is classified as neutral rather than positive or negative

#### Scenario: Percentage precision

- **WHEN** a session closes at 100 and the preceding trading session closed at 3
- **THEN** the daily change is computed without rounding intermediate results and is not truncated to a whole number

### Requirement: Previous trading session resolution

The system SHALL determine the comparison baseline as the most recent earlier
session that actually traded, and SHALL NOT use the immediately preceding
calendar date.

The system SHALL resolve the baseline across weekends and across exchange
holidays, and across a month boundary when a session is the first trading day
of its month.

#### Scenario: Session follows a weekend

- **WHEN** a Monday session is compared and the preceding Friday was a trading day
- **THEN** the baseline is Friday's closing value, not Sunday's or Saturday's

#### Scenario: Session follows an exchange holiday

- **WHEN** a session immediately follows one or more exchange holidays
- **THEN** the baseline is the closing value of the last session that traded before the holiday period

#### Scenario: First trading day of a month

- **WHEN** a session is the first trading day of its month and the last trading session fell in the previous month
- **THEN** the baseline is drawn from the previous month's final session, using data outside the displayed month

#### Scenario: No earlier session is available

- **WHEN** no earlier trading session's closing value can be obtained
- **THEN** the system reports the daily change for that session as unavailable rather than assuming a baseline of zero or reusing the session's own close

### Requirement: Zero and invalid baselines are handled safely

The system SHALL treat a baseline of exactly zero as an unusable denominator
and SHALL report the affected session's daily change as unavailable instead of
producing an infinite or undefined value.

#### Scenario: Previous close is zero

- **WHEN** the resolved baseline closing value is exactly zero
- **THEN** the daily change for that session is reported as unavailable and no non-finite value is produced

#### Scenario: Missing baseline

- **WHEN** the baseline session's closing value is absent or not a valid number
- **THEN** the daily change for that session is reported as unavailable

### Requirement: Closing values only

The system SHALL classify a completed session using its official daily closing
value.

It SHALL NOT use intraday prices, live current market price, or any value
derived from a quote endpoint as a substitute for a historical daily close.

#### Scenario: Only closing values drive classification

- **WHEN** a day's classification is produced
- **THEN** it is derived exclusively from daily closing values returned by the history source, with no intraday or live-quote input

### Requirement: Incomplete current session is not classified

The system SHALL NOT present the current day as a confirmed trading result
while its session is still in progress.

#### Scenario: Today during an open session

- **WHEN** the selected index's exchange is currently trading and the current date is being classified
- **THEN** the system marks that date as pending or unavailable rather than assigning it a confirmed positive or negative result

### Requirement: Adjusted versus unadjusted close is consistent and documented

The system SHALL use one close convention consistently for a given index's
source, and the chosen convention SHALL be documented.

#### Scenario: Convention is stated

- **WHEN** the feature's documentation is consulted
- **THEN** it states which close convention each supported index uses and why

### Requirement: Monthly movement is a compounded index-level return

The system SHALL compute a month's total movement as the percentage change from
the closing value of the trading session preceding the month's first available
session to the closing value of the month's last available session.

The system SHALL NOT present the arithmetic sum of the month's daily
percentages as the month's total movement.

#### Scenario: Complete month

- **WHEN** a month has a known opening baseline and a known final close
- **THEN** the monthly movement is `((finalClose − openingBaseline) / openingBaseline) × 100`

#### Scenario: Sum of daily changes differs from monthly movement

- **WHEN** a month's daily percentages do not sum to its compounded movement
- **THEN** the displayed monthly figure is the compounded value and is distinguishable from any sum of daily changes

#### Scenario: Monthly baseline uses the prior session

- **WHEN** the month's first available session is computed
- **THEN** its opening baseline is the close of the preceding trading session, which may fall in the previous month

#### Scenario: Zero opening baseline

- **WHEN** the month's opening baseline is exactly zero or unavailable
- **THEN** the monthly movement is reported as unavailable rather than as a non-finite value

### Requirement: Monthly summary counts and extremes

The system SHALL report, for the displayed month, the number of positive,
negative and unchanged trading sessions, together with the best-performing and
worst-performing session.

#### Scenario: Counting sessions by classification

- **WHEN** a month's sessions have been classified
- **THEN** the counts of positive, negative and unchanged sessions each exclude sessions whose change is unavailable

#### Scenario: Best and worst session

- **WHEN** a month contains at least one classified session
- **THEN** the best and worst sessions are identified by their daily percentage change, and a tie resolves deterministically

#### Scenario: Month with no classified sessions

- **WHEN** every session in the displayed month has an unavailable change
- **THEN** the summary reports no best or worst session rather than defaulting to zero

### Requirement: Partial data is identified as partial

The system SHALL indicate when a month's summary or movement is computed from
incomplete data, and SHALL NOT present such a summary as complete.

#### Scenario: Month is still in progress

- **WHEN** the displayed month is the current month
- **THEN** the summary identifies itself as partial or in progress

#### Scenario: Sessions are missing from a past month

- **WHEN** one or more expected sessions in a past month could not be classified
- **THEN** the summary indicates that it is based on incomplete data
