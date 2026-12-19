# Spec Delta

## Purpose

Repairs Market Calendar frontend error handling, query retry behaviour, and
desktop/tablet cell sizing so users see accurate state-specific messaging,
non-retryable statuses do not trigger redundant requests, and calendar cells
remain compact and visually aligned across desktop, tablet, and mobile
viewports.

## ADDED Requirements

### Requirement: Distinct state messaging and contextual retry

The Market Calendar SHALL distinguish `unauthenticated` (`401`),
`email-unverified` (`403`), `rate-limited` (`429`), `error` (unavailable),
`empty` (no sessions in month), and `stale` (cached fallback) states.

Authentication (`401`) and verification (`403`) failures SHALL never display
`"Index history unavailable"`. A retry button SHALL appear only when retrying
makes sense (`error`, `rate-limited`, and `stale`).

#### Scenario: Unauthenticated or email-unverified response

- **WHEN** `/api/index-history` returns `401` or `403`
- **THEN** the calendar displays `"Sign in required"` (for `401`) or `"Email verification required"` (for `403`), omits any retry button, and never renders `"Index history unavailable"`

#### Scenario: Rate-limited response

- **WHEN** `/api/index-history` returns `429` (optionally with a `Retry-After` header)
- **THEN** the calendar displays `"Too many requests"` with guidance (including the wait interval when provided) and offers a manual retry control

#### Scenario: Stale cached response

- **WHEN** `/api/index-history` returns HTTP `200` with `stale: true`
- **THEN** the calendar renders the cached sessions alongside a non-blocking `"Showing cached data"` notice with a manual refresh control

### Requirement: Index-history query retry policy and baseline preservation

Index-history React Query hooks SHALL NOT automatically retry HTTP `400`,
`401`, `403`, `404`, `405`, `429`, or cancelled requests, and SHALL bound
automatic retries on transient `5xx` or network failures.

The hook SHALL preserve previous-month neighbour fetching whenever the
displayed month requires a prior-month closing baseline for daily and monthly
return calculations.

#### Scenario: Non-retryable client statuses

- **WHEN** `/api/index-history` responds with `401`, `403`, or `429`
- **THEN** the index-history query issues zero automatic retries

#### Scenario: Previous-month baseline preservation

- **WHEN** a displayed month's first trading session requires the preceding month's final close
- **THEN** the hook fetches the neighbour month so first-session daily returns and monthly compounded returns remain accurate

### Requirement: Bounded desktop and tablet calendar sizing

On desktop viewports (`> 1024px`), calendar cells SHALL be capped at
approximately `60px` square across seven equal weekday columns (`~444px`
maximum grid width), with the summary and detail column aligned beside the
calendar without a large artificial gap.

On tablet viewports (`<= 1024px`), the calendar SHALL collapse to a compact,
centered single column matching the bounded calendar width.

#### Scenario: Desktop viewport sizing

- **WHEN** the Market Calendar is rendered at `1440px` width in dark or light theme
- **THEN** individual day cells measure at most `60px` square, the calendar grid measures approximately `444px` wide, and the summary/detail panel aligns beside it with no horizontal overflow

#### Scenario: Tablet viewport sizing

- **WHEN** the Market Calendar is rendered at `768px` width in dark or light theme
- **THEN** the calendar renders in a centered single-column layout capped at `444px` with cells at most `60px` square and no horizontal overflow

### Requirement: Mobile sizing and loading skeleton stability

On mobile viewports (`<= 640px`), the calendar SHALL retain the compact `42px`
sizing intent, fit the available width with zero horizontal overflow, and
preserve the mobile detail bottom sheet.

Loading skeletons SHALL share the same grid width and cell sizing constraints
so the page does not jump when data loads, while preserving light/dark themes,
accessibility, touch usability, and existing market-state colours.

#### Scenario: Mobile viewport sizing

- **WHEN** the Market Calendar is rendered at `390px` or `360px` width in dark or light theme
- **THEN** the grid fits within the viewport width with zero horizontal overflow, retains touch-friendly cell sizing, and opens the mobile detail sheet on day selection

#### Scenario: Loading skeleton stability

- **WHEN** the Market Calendar transitions from its loading skeleton to populated month data
- **THEN** the skeleton grid shares the exact width constraints of the loaded calendar grid so no horizontal layout jump occurs
