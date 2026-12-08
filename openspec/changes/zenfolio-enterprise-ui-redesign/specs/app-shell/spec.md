# Spec Delta

## Purpose

Defines the shared application shell, primary and secondary navigation across all sections, top utility bar, loading skeletons, and error/not-found boundaries.

## ADDED Requirements

### Requirement: Single cohesive enterprise navigation architecture
The system SHALL replace the duplicate icon-only rail and floating center pill bar with a single labeled, collapsible desktop sidebar and a compact mobile navigation drawer covering every application destination.

#### Scenario: Navigating all 14 dashboard destinations on desktop
- **WHEN** an authenticated user views the dashboard on desktop (`>= 1024px`)
- **THEN** a structured sidebar groups and labels all existing sections (`Overview`, `Portfolio`, `Trades`, `History`, `Journal`, `Charts`, `Sectors`, `Analytics`, `Watchlist`, `News`, `AI Insights`, `Alerts`, `Export`, `Brokers`) and allows collapsing to a compact icon rail with tooltips

#### Scenario: Switching sections via direct URL or navigation click
- **WHEN** a user activates a sidebar item or navigates directly to `/dashboard/:section`
- **THEN** the active destination is marked with `aria-current="page"`, its section view renders with zero duplicate horizontal pill navigation, and unknown section slugs render a dedicated 404 state

### Requirement: Workspace top bar and operational status clarity
The system SHALL provide a unified sticky workspace header showing the current section context, NSE market session status, live-quote freshness timestamp, global symbol search, refresh trigger, triggered-alerts popover, data/integrations shortcut, assistant toggle, and account menu.

#### Scenario: Monitoring live data freshness in the header
- **WHEN** quotes refresh or fail to load on the dashboard
- **THEN** the header displays the active refresh state, live/EOD/unavailable freshness context, last-updated IST timestamp, and an accessible inline retry banner if pricing fails

#### Scenario: Opening notifications and account controls via keyboard
- **WHEN** a user tabs through header controls and activates notifications or the account menu with `Enter` or `Space`
- **THEN** dialogs and popovers trap focus cleanly, render semantic headings, open anchored to their trigger, and dismiss via `Escape` returning focus cleanly

### Requirement: Content-shaped loading and non-shifting layouts
The system SHALL display a content-shaped application shell skeleton matching the redesigned sidebar, header, KPI grid, and table proportions during session restoration and initial portfolio hydration.

#### Scenario: Transitioning from sign-in or loading to populated dashboard
- **WHEN** authentication completes or portfolio data loads initially
- **THEN** structural placeholders prevent cumulative layout shift and never flash empty-state copy prior to hydration
