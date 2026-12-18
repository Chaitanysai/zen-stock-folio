# Spec Delta

## Purpose

Establishes, for each supported exchange, which dates actually traded, so the
calendar can distinguish a real non-trading day from a day whose price data is
merely missing.

## ADDED Requirements

### Requirement: Per-exchange trading calendars

The system SHALL maintain a separate trading calendar for each supported
exchange, covering NSE, BSE, NYSE and Nasdaq.

Each calendar SHALL be able to classify a given date as a trading day or a
non-trading day, and SHALL identify the reason for a non-trading day as either
a weekend or a named holiday.

#### Scenario: Weekend date

- **WHEN** a Saturday or Sunday is classified
- **THEN** it is a non-trading day with weekend as the reason

#### Scenario: Holiday date

- **WHEN** a weekday appearing in the exchange's holiday list is classified
- **THEN** it is a non-trading day with that holiday's name as the reason

#### Scenario: Ordinary weekday

- **WHEN** a weekday is absent from the exchange's holiday list
- **THEN** it is classified as a trading day

### Requirement: Calendar coverage is explicit

Each exchange calendar SHALL declare its coverage for a given year as
verified, provisional or missing.

A calendar marked provisional SHALL cause consumers to receive that coverage
signal so the interface can present a caveat. A calendar with no entry for a
year SHALL be reported as missing rather than assumed empty.

#### Scenario: Verified year

- **WHEN** an exchange's holiday list for a year has been checked against an authoritative source
- **THEN** that year's coverage is reported as verified

#### Scenario: Provisional year

- **WHEN** an exchange's holiday list for a year contains only fixed-date holidays and omits announced or lunar-dependent ones
- **THEN** that year's coverage is reported as provisional and the interface can surface the limitation

#### Scenario: Shared-list exchange without its own verification

- **WHEN** an exchange (BSE) shares another exchange's (NSE) verified holiday list but has not been independently verified against its own circular
- **THEN** its year's coverage is reported as provisional rather than verified, and the same holiday names and special sessions apply

#### Scenario: Missing year

- **WHEN** an exchange's calendar has no entry for the requested year
- **THEN** coverage is reported as missing and the system does not treat the absence of holiday entries as evidence that every weekday traded

### Requirement: Missing price data is never rendered as a holiday

The system SHALL determine a date's non-trading status from the exchange
calendar alone.

It SHALL NOT infer that a date was a holiday, or that it was a trading day,
from the presence or absence of historical price data.

#### Scenario: Expected session has no price data

- **WHEN** a date is a trading day by the exchange calendar but no closing value is available for it
- **THEN** the date is presented as an unavailable trading day, not as a holiday

#### Scenario: Holiday has incidental price data

- **WHEN** the upstream provider returns a value for a date the exchange calendar marks as a holiday
- **THEN** the date remains a holiday and is not classified as a trading session

### Requirement: Non-trading status does not depend on API responses

The system SHALL derive trading-day status from the calendar and clock only.

It SHALL NOT treat a successful or failed provider response as evidence of
whether an exchange was open.

#### Scenario: Provider success after close

- **WHEN** a provider returns data outside trading hours
- **THEN** the exchange is still reported as closed, because status is not inferred from the response

#### Scenario: Provider failure during a session

- **WHEN** a provider fails while the exchange is genuinely open
- **THEN** the exchange is still reported as open, and the failure is treated as a data-availability problem instead

### Requirement: Timezone-correct date resolution

The system SHALL resolve a session's calendar date in the exchange's own
timezone, not the viewer's local timezone.

#### Scenario: Viewer in a different timezone

- **WHEN** a user located in a timezone other than the exchange's views a session date
- **THEN** the date shown is the date the session traded on at the exchange, unaffected by the viewer's offset

#### Scenario: Indian session viewed from a US timezone

- **WHEN** an Indian session is viewed from a US timezone
- **THEN** its date is resolved in Asia/Kolkata and does not shift by a day

### Requirement: Special sessions override the regular rules

The system SHALL support explicitly configured special sessions that trade on a
date the regular rules would otherwise mark as closed.

#### Scenario: Special session on a non-trading day

- **WHEN** an exchange runs a special session on a date that is otherwise a weekend or holiday
- **THEN** that date is treated as a trading day for the special session's configured hours

#### Scenario: No special session configured

- **WHEN** a date has no special session configured
- **THEN** the regular weekend and holiday rules apply unchanged
