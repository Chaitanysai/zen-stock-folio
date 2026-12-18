# Spec Delta

## Purpose

Supplies daily closing values for the supported benchmark indices from the
existing server-side market infrastructure, so the dashboard can classify any
past trading session without a second data source or exposed provider secrets.

## ADDED Requirements

### Requirement: Supported index registry

The system SHALL define a server-side registry of supported indices, each
mapping a stable index id to its upstream data symbol, display name, currency,
exchange calendar and number-formatting locale.

The registry SHALL contain exactly: `NIFTY50` (NIFTY 50, India, INR, NSE
calendar), `SENSEX` (BSE SENSEX, India, INR, BSE calendar), `SP500` (S&P 500,
United States, USD, NYSE calendar) and `NASDAQ` (NASDAQ Composite, United
States, USD, Nasdaq calendar).

#### Scenario: Requesting a supported index

- **WHEN** a client requests history for an id present in the registry
- **THEN** the system resolves that index's upstream symbol, currency, calendar and locale from the registry and proceeds

#### Scenario: Requesting an unsupported index

- **WHEN** a client requests history for an id absent from the registry
- **THEN** the system responds with a client error and does not contact any upstream provider

### Requirement: Index history endpoint

The system SHALL expose an authenticated `GET /api/index-history` endpoint
accepting an index id and an inclusive date range, returning the daily closing
values for that index within the range.

Each returned session SHALL carry its trading date and its daily closing value.
The response SHALL identify the index, the resolved currency, the requested
range, and whether the payload was served from cache.

#### Scenario: Successful range request

- **WHEN** an authenticated client requests a valid index id and a well-formed inclusive date range
- **THEN** the system returns each available session in that range with its date and closing value, ordered by date ascending

#### Scenario: Range covering a non-trading period

- **WHEN** the requested range contains weekends or exchange holidays
- **THEN** the system omits those dates from the returned sessions rather than returning placeholder or zero values

#### Scenario: Malformed request

- **WHEN** a client sends a missing index id, an unparseable date, or a range whose end precedes its start
- **THEN** the system responds with a client error identifying the offending input

#### Scenario: Range exceeds the permitted span

- **WHEN** a client requests a range longer than the endpoint's documented maximum
- **THEN** the system responds with a client error stating the maximum permitted span

### Requirement: Authentication parity with existing data endpoints

The endpoint SHALL require a valid Firebase ID token and SHALL be subject to
the same per-user rate-limit and request-size discipline as the existing
authenticated data endpoints.

The endpoint SHALL NOT expose any provider credential, upstream URL or raw
upstream payload to the client.

#### Scenario: Unauthenticated call

- **WHEN** a caller omits or presents an invalid bearer token
- **THEN** the system responds `401` and does not contact any upstream provider

#### Scenario: Rate limit exceeded

- **WHEN** a caller exceeds the endpoint's per-user budget within the window
- **THEN** the system responds `429` with a `Retry-After` header

#### Scenario: Response contains no secrets

- **WHEN** any successful response is inspected
- **THEN** it contains only index metadata and session values, with no credentials, upstream request URLs or provider error bodies

### Requirement: History caching

The system SHALL cache index history per index and per calendar month, so that
navigating repeatedly between the same months does not re-request upstream data.

Cache lifetime SHALL distinguish settled months from the month containing the
current date: a month entirely in the past SHALL be cached long-lived, while
the month containing the current date SHALL be cached briefly so the latest
session is not withheld.

#### Scenario: Revisiting a settled month

- **WHEN** the same past month is requested again within its cache lifetime
- **THEN** the system serves the cached sessions without contacting the provider

#### Scenario: Current month is not over-cached

- **WHEN** the month containing the current date is requested
- **THEN** the system treats any cached entry for that month as short-lived so a newly settled session becomes visible within a bounded delay

### Requirement: Stale data is labelled

When the system serves history from cache because an upstream provider failed
or is unreachable, it SHALL mark the response as stale and SHALL report when
the served data was originally obtained.

It SHALL NOT present cached data as freshly fetched, and it SHALL NOT cache or
return provider error payloads as session data.

#### Scenario: Provider failure with a warm cache

- **WHEN** the provider request fails but a cached history entry exists for the requested month
- **THEN** the system serves the cached sessions and marks the response stale with the original fetch time

#### Scenario: Provider failure with no cache

- **WHEN** the provider request fails and no cached entry exists
- **THEN** the system responds with an unavailable status and an error message, and does not return invented session values

### Requirement: Upstream value validation

The system SHALL reject any upstream session whose closing value is missing,
non-numeric, non-finite or not greater than zero, and SHALL exclude it from the
returned sessions.

#### Scenario: Session with an unusable closing value

- **WHEN** the provider returns a session with a null, non-numeric, non-finite or non-positive closing value
- **THEN** the system omits that session from the response

#### Scenario: All upstream values unusable

- **WHEN** every session the provider returned fails validation
- **THEN** the system treats the provider call as failed for caching and error-reporting purposes
